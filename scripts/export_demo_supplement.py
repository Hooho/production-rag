"""Export complete read-only collections for the static demo, before scrubbing."""

import json
import os
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from threading import Lock

sys.path.insert(0, "/app")
from scripts.demo_scrub import scrub
from sqlalchemy import create_engine
from app.auth import create_access_token
from app.mysql.store import database_url
from app.runtime_config import bind
from app.graph import query as graph, versions

engine = create_engine(database_url(), pool_pre_ping=True)
bind(engine)
token = create_access_token("admin", os.environ["JWT_SECRET"])
errors = {}
output_lock = Lock()
batches = set()


class ResourceSink(dict):
    count = 0

    def __setitem__(self, key, value):
        clean = scrub(json.loads(json.dumps(value, ensure_ascii=False, default=str)))
        with output_lock:
            print(
                json.dumps({"path": key, "value": clean}, ensure_ascii=False),
                flush=True,
            )
            self.count += 1
        if key in {
            "/documents",
            "/sessions",
            "/eval/runs",
            "/eval/corpus",
            "/graph/experiments",
        }:
            super().__setitem__(key, value)
        if isinstance(value, dict):
            for run in value.get("runs", []):
                if isinstance(run, dict) and run.get("batch_id"):
                    batches.add(str(run["batch_id"]))


result = ResourceSink()


def get(path):
    global token
    try:
        request = urllib.request.Request(
            "http://127.0.0.1:8000" + path, headers={"Authorization": "Bearer " + token}
        )
        with urllib.request.urlopen(request, timeout=120) as response:
            value = json.load(response)
        errors.pop(path, None)
        result[path] = value
        return value
    except urllib.error.HTTPError as error:
        if error.code == 401:
            token = create_access_token("admin", os.environ["JWT_SECRET"])
            request = urllib.request.Request(
                "http://127.0.0.1:8000" + path,
                headers={"Authorization": "Bearer " + token},
            )
            try:
                with urllib.request.urlopen(request, timeout=120) as response:
                    value = json.load(response)
                errors.pop(path, None)
                result[path] = value
                return value
            except Exception as retry_error:
                error = retry_error
        errors[path] = str(error)
        return None
    except Exception as error:
        errors[path] = str(error)
        return None


def collect(paths):
    with ThreadPoolExecutor(max_workers=2) as pool:
        for _ in pool.map(get, sorted(set(paths))):
            pass


def full_pages(path, field="items", size=100):
    sep = "&" if "?" in path else "?"
    first = get(f"{path}{sep}page=1&page_size={size}")
    if first is None:
        return None
    items = list(first.get(field, []))
    total = first.get("total", len(items))
    for page in range(2, (total + size - 1) // size + 1):
        value = get(f"{path}{sep}page={page}&page_size={size}")
        if value is None:
            return None
        items.extend(value.get(field, []))
    return {**first, field: items, "total": len(items)}


if "--document-versions-only" in sys.argv:
    listing = get("/documents") or {}
    queue = [doc["document_id"] for doc in listing.get("documents", [])]
    current = set(queue)
    seen = set()
    while queue:
        did = queue.pop()
        if did in seen:
            continue
        seen.add(did)
        detail = get("/documents/" + did) or {}
        related = (detail.get("versions") or []) + (
            [detail["pending"]] if isinstance(detail.get("pending"), dict) else []
        )
        for version in related:
            if version.get("document_id"):
                queue.append(version["document_id"])
        if detail.get("owner") == "admin":
            get("/documents/" + did + "/problems")
        if did in current:
            continue
        value = full_pages("/documents/" + did + "/chunks", "chunks")
        if value:
            result["$chunks/" + did] = value
            for chunk in value["chunks"]:
                cid = chunk["chunk_id"]
                result["/chunks/" + urllib.parse.quote(cid, safe="")] = {
                    "chunk_id": cid,
                    "title": chunk.get("document_title") or detail.get("title", ""),
                    "heading": " / ".join(chunk.get("heading_path") or []),
                    "content": chunk["content"],
                }
        collect(
            [
                "/documents/" + did + "/graph" + suffix
                for suffix in [
                    "?view=network",
                    "?view=entities",
                    "?view=relations",
                    "?view=merges",
                    "/review",
                    "/check",
                ]
            ]
        )
    result["$export_errors"] = errors
    print(f"Exported {len(seen)} document versions", file=sys.stderr)
    raise SystemExit

if "--agent-history-only" in sys.argv:
    sessions = get("/sessions") or {}
    ids = set()
    for session in sessions.get("sessions", []):
        sid = session.get("session_id") or session.get("id")
        page = get("/sessions/" + sid + "?limit=50")
        while page:
            for message in page.get("messages", []):
                if message.get("response", {}).get("mode") == "agent":
                    ids.add(message["id"])
            if not page.get("has_more") or not page.get("messages"):
                break
            page = get(
                "/sessions/"
                + sid
                + "?limit=50&before="
                + urllib.parse.quote(page["messages"][0]["id"], safe="")
            )
    collect(["/agent/runs/" + id for id in ids])
    result["$export_errors"] = errors
    print(f"Exported {len(ids)} Agent details", file=sys.stderr)
    raise SystemExit
if "--collections-only" in sys.argv:
    collect(
        [
            "/documents",
            "/settings/ui",
            "/settings/runtime",
            "/eval/corpus",
            "/inspection/issues?page=1&page_size=100",
            "/admin/document-reviews?status=pending",
            "/admin/document-reviews?status=done",
        ]
    )
    for doc in result["/documents"]["documents"]:
        did = doc["document_id"]
        value = full_pages("/documents/" + did + "/chunks", "chunks")
        if value:
            result["$chunks/" + did] = value
            for chunk in value["chunks"]:
                cid = chunk["chunk_id"]
                result["/chunks/" + urllib.parse.quote(cid, safe="")] = {
                    "chunk_id": cid,
                    "title": chunk.get("document_title") or doc["title"],
                    "heading": " / ".join(chunk.get("heading_path") or []),
                    "content": chunk["content"],
                }
    for entry in (result.get("/eval/corpus") or {}).get("items", []):
        value = full_pages("/eval/corpus/" + entry["id"] + "/chunks", "chunks", 10)
        if value:
            result["$corpus/" + entry["id"]] = value
    for status in ["pending", "done"]:
        listing = get("/admin/document-reviews?status=" + status) or {}
        for review in listing.get("items", []):
            path = "/admin/document-reviews/" + review["id"]
            detail = get(path + "?page=1") or {}
            for page in range(
                2, (detail.get("chunks") or {}).get("total_pages", 1) + 1
            ):
                get(path + "?page=" + str(page))
    issues = full_pages("/inspection/issues") or {}
    for issue in issues.get("items", []):
        detail = get("/inspection/issues/" + issue["id"]) or {}
    result["$export_errors"] = errors
    print(
        f"Exported {result.count} supplemental collections; {len(errors)} errors",
        file=sys.stderr,
    )
    raise SystemExit
collect(
    [
        "/documents",
        "/sessions",
        "/history",
        "/admin/users",
        "/admin/data-permissions",
        "/eval/runs",
        "/eval/corpus",
        "/eval/document-candidates",
        "/eval/config-templates",
        "/graph/experiments",
        "/graph/experiments/options",
    ]
)
paths = []
for doc in result["/documents"]["documents"]:
    did = doc["document_id"]
    value = full_pages("/documents/" + did + "/chunks", "chunks")
    if value:
        result["$chunks/" + did] = value
        for chunk in value["chunks"]:
            cid = chunk["chunk_id"]
            result["/chunks/" + urllib.parse.quote(cid, safe="")] = {
                "chunk_id": cid,
                "title": chunk.get("document_title") or doc["title"],
                "heading": " / ".join(chunk.get("heading_path") or []),
                "content": chunk["content"],
            }
    paths.extend(
        "/documents/" + did + "/graph/check/" + step
        for step in ["glean", "relation", "type", "split"]
    )
    paths.append("/documents/" + did)
    with engine.connect() as connection:
        build = graph.latest_build(connection, did)
        saved = list(versions.listing(connection, did)) if build else []
    if not build:
        continue
    print(
        f"Exporting graph for {did}: {len(saved)} versions", file=sys.stderr, flush=True
    )
    for vid in [None] + [str(v["id"]) for v in saved]:
        meta = graph.document_graph(engine, did, view="network", version_id=vid)
        read_id = (
            meta.get("version", {}).get("id") if meta.get("version") else build["id"]
        )
        with engine.connect() as connection:
            entities = graph.entity_rows(connection, [read_id])
            relations = graph.relation_rows(connection, [read_id])
            merges = graph.merge_rows(connection, read_id)
        result["$graph/" + did + "/" + (vid or "current")] = {
            "meta": meta,
            "entities": graph.entity_list(entities, relations),
            "relations": relations,
            "merges": merges,
        }
        for entity in entities:
            suffix = "?document_id=" + did + ("&version=" + vid if vid else "")
            result["/graph/entities/" + entity["id"] + suffix] = graph.entity_detail(
                engine, entity["id"], document_id=did, version_id=vid
            )
    paths.append("/documents/" + did + "/graph/review/entities")
with engine.connect() as connection:
    active = graph.visible_builds(connection)
    ids = [row["id"] for row in active]
    entities = graph.entity_rows(connection, ids)
    relations = graph.relation_rows(connection, ids)
result["$graph/global"] = {
    "meta": graph.overview(engine),
    "entities": graph.entity_list(entities, relations),
    "relations": relations,
    "merges": [],
}
for entity in entities:
    result["/graph/entities/" + entity["id"]] = graph.entity_detail(
        engine, entity["id"]
    )
for session in (result.get("/sessions") or {}).get("sessions", []):
    sid = session.get("session_id") or session.get("id")
    if sid:
        paths.append("/sessions/" + urllib.parse.quote(sid, safe=""))
for run in (result.get("/eval/runs") or {}).get("runs", []):
    paths.append("/eval/runs/" + urllib.parse.quote(run["id"], safe=""))
for entry in (result.get("/eval/corpus") or {}).get("items", []):
    eid = entry["id"]
    paths.append("/eval/corpus/" + eid)
    value = full_pages("/eval/corpus/" + eid + "/chunks", "chunks", 10)
    if value:
        result["$corpus/" + eid] = value
for experiment in (result.get("/graph/experiments") or {}).get("items", []):
    paths.append("/graph/experiments/" + experiment["id"])
collect(paths)
for session in (result.get("/sessions") or {}).get("sessions", []):
    sid = session.get("session_id") or session.get("id")
    if not sid:
        continue
    page = get("/sessions/" + sid + "?limit=50")
    while page and page.get("has_more") and page.get("messages"):
        before = page["messages"][0]["id"]
        page = get(
            "/sessions/"
            + sid
            + "?limit=50&before="
            + urllib.parse.quote(before, safe="")
        )
collect(["/eval/batches/" + bid for bid in batches])
result["$export_errors"] = errors
print(
    f"Exported {result.count} resources; {len(errors)} unavailable endpoints",
    file=sys.stderr,
)
