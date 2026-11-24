import hashlib
import json
from hmac import compare_digest

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from ..runtime_config import snapshot


class RetrievalLabInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    question: str = Field(min_length=1, max_length=2000)
    baseline: str | None = Field(default=None, pattern=r"^[a-f0-9]{64}$")
    graph: bool | None = None
    return_limit: int | None = Field(default=None, ge=1, le=50)


def run_retrieval_lab(store, models, search, owner, body):
    config = snapshot()
    scope = store.readable_scope(owner)
    revision = hashlib.sha256(
        json.dumps(
            [owner, body.question, config, scope["versions"]],
            sort_keys=True,
            default=str,
        ).encode()
    ).hexdigest()
    if body.baseline and not compare_digest(body.baseline, revision):
        raise HTTPException(409, "检索配置或可见文档已变化，请重新运行基准")
    if not body.baseline and (body.graph is not None or body.return_limit is not None):
        raise HTTPException(422, "请先运行基准")
    count_mode = config["source_selection_mode"] == "count"
    if not count_mode and body.return_limit is not None:
        raise HTTPException(422, "按 Token 预算检索时，不能调整返回条数")

    graph = config["graph_retrieval"] if body.graph is None else body.graph
    methods = ("dense", "keyword") + (("graph",) if graph else ())
    result = search.execute(
        store,
        models,
        owner,
        [body.question],
        body.question,
        methods=methods,
        scope=scope,
        return_limit=body.return_limit,
        config_snapshot=config,
    )
    return {
        "baseline": revision,
        "graph": graph,
        "return_limit": result["stats"]["return_limit"] if count_mode else None,
        "token_budget": result["stats"]["source_token_budget"],
        "items": [
            {
                "chunk_id": item["chunk_id"],
                "title": item["title"],
                "summary": item["text"][:240],
                "methods": item["retrieval_methods"],
            }
            for item in result["sources"]
        ],
    }
