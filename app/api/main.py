from ..evaluation import configuration as eval_configuration
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hashlib
import json
import logging
import mimetypes
import os
import time
from queue import Empty, Queue
from pathlib import Path
from threading import Lock, Thread
from typing import Any, Literal
from uuid import UUID, uuid4

import openai
import httpx
from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    UploadFile,
)
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import and_, case, delete, func, or_, select
from sqlalchemy.exc import IntegrityError

from ..agent.service import Agent
from ..model_catalog import SUPPORTED_PROVIDERS, list_models
from ..agentic.records import (
    load_run as load_agent_run,
    save_run as save_agent_run,
    summary as agent_summary,
)
from ..agentic.service import AgentFailed, AgentMode
from ..memory import outbox as memory_outbox
from ..mysql import step_judgments
from . import live as live_state
from .live import LiveLog
from .retrieval_lab import RetrievalLabInput, run_retrieval_lab
from ..business.sample_data import MAX_COUNT, generate_preview
from ..business.definitions import ACTIONS, DATA_TYPES, public_schema
from ..business.service import (
    DataError,
    can_pick,
    create_batch,
    create_record,
    delete_batch,
    delete_record,
    list_records,
    permission_matrix,
    ref_options,
    require,
    save_permission,
    update_record,
    user_permissions,
)
from ..auth import (
    authenticate,
    check_groups,
    create_user,
    decode_access_token,
    hash_password,
    issue_tokens,
    load_user,
    revoke_refresh_token,
    revoke_user_tokens,
    rotate_refresh_token,
    seed_users,
    set_user_groups,
)
from ..evaluation.dataset import (
    QUESTION_TYPES,
    append_items,
    corpus_text,
    generate_items,
    load_dataset,
    mark_reviewed,
    update_prelude,
    next_item_id,
    next_pair_id,
    select_split,
    validate_dataset,
)
from ..evaluation.results import (
    compare_runs,
    delete_run,
    execute_run,
    import_result_files,
    list_runs,
    load_run,
    previous_run,
    save_run,
    start_run,
    save_run_note,
)
from ..evaluation.retrieval import SUITES, VARIANTS, import_corpus
from ..evaluation import corpus as eval_corpus, regression, suites as special_suites
from ..evaluation import params as eval_params
from ..evaluation import batch as eval_batch
from ..evaluation.retrieval import EVAL_OWNER
from ..tools.search import limit_titles
from ..evaluation.evidence import locate_evidence, load_chunk
from .. import prompts, runtime_config
from . import graph_routes
from ..graph import query as graph_query
from ..ingestion.parser import ALLOWED_EXTENSIONS, UNSUPPORTED_MESSAGE
from ..inspection.diagnosis import CATEGORIES as DIAGNOSIS_CATEGORIES
from ..inspection.schedule import load_schedule, save_schedule, schedule_view
from ..inspection.service import (
    CLOSE_REASONS,
    KINDS as INSPECTION_KINDS,
    LOCK_KEY as INSPECTION_LOCK,
    MANUAL_STATUSES,
    STATUSES as INSPECTION_STATUSES,
    InspectionBusy,
    get_issue,
    list_issues,
    list_runs as list_inspection_runs,
    replay_event,
    run_inspection,
    update_issue,
    verify_issue,
)
from ..agent.response import ResponseAgent
from ..models import Models
from ..memory.service import Memory
from ..memory.view import list_sessions as list_memory, session_detail as memory_detail
from ..mysql.store import (
    agent_rounds,
    agent_runs,
    data_permissions,
    document_heads,
    document_reviews,
    document_shares,
    document_steps,
    documents,
    feedback,
    memory_outbox as memory_outbox_table,
    run_errors,
    runs,
    sessions,
    user_group_members,
    user_groups,
    users,
)
from ..observability import FEEDBACK_REASONS, run_columns, summarize_run
from ..overview import RANGES as OVERVIEW_RANGES, overview as build_overview
from ..security import detect_injection
from ..security_model import InjectionModel
from ..security_samples import (
    CATEGORIES as INJECTION_CATEGORIES,
    NORMAL_QUESTIONS,
    SOURCES as INJECTION_SOURCES,
    InjectionSamples,
)
from ..storage import Storage
from .. import document_reviews as reviews


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("production-rag")
# 从 Authorization: Bearer <令牌> 读取访问令牌；auto_error 关闭后由 current_user 统一返回中文 401。
bearer = HTTPBearer(auto_error=False)


class ChatInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    session_id: UUID
    request_id: UUID
    question: str = Field(min_length=1, max_length=2000)


# 界面发起评测的参数：评测类型、题目范围和检索实验组（消融、参数对比）。
class EvalRunInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[1, 2] = 1
    mode: Literal["fixed", "agent"] = "fixed"
    methods: list[Literal["dense", "keyword", "graph"]] = Field(
        default_factory=lambda: ["dense", "keyword"], min_length=1, max_length=3
    )
    # retrieval / generation 是调参评测（按 split 选开发集或留出集）；special 是专项评测（按 suite_ids 选专项）。
    kind: str = Field("retrieval", pattern="^(retrieval|generation|special)$")
    split: str = Field("dev", pattern="^(dev|holdout|all)$")
    suites: list[str] = Field(default_factory=list, max_length=len(SUITES))
    suite_ids: list[str] = Field(default_factory=list, max_length=50)
    # 多轮对话专项是否把记忆参数换成几组各跑一遍（默认只用当前设置）。
    compare_memory: bool = False
    # 检索评测跑哪些模式：fixed 固定流程、agent（Agent 自己决定怎么检索）；可以只跑一个，也可以一起跑。
    modes: list[Literal["fixed", "agent"]] = Field(
        default_factory=lambda: ["fixed"], min_length=1, max_length=2
    )
    # 用评测语料库里的哪几份语料（编号）；不传或为空就是全部。只导入、只检索勾选的。
    corpus_ids: list[str] = Field(default_factory=list, max_length=200)
    # 只对这一次评测生效的参数：模型、评审模型、运行参数、提示词版本，不写的项跟随系统设置
    # （结构和校验见 app/evaluation/params.py）。
    params: dict | None = None
    # 一次跑多组配置时这一组的名字（只在批次里用，不写就叫配置 A、B…）。
    label: str | None = Field(None, max_length=40)


# 一次评测跑多组配置：每组就是一份完整的发起表单，按顺序各跑一遍，放进同一份批次报告（app/evaluation/batch.py）。
class EvalConfigTemplateInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=80)
    config: EvalRunInput


class EvalBatchInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field("", max_length=60)
    configs: list[EvalRunInput] = Field(..., min_length=1, max_length=4)


class EvalTargetInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(..., min_length=1)
    position: int = Field(..., ge=0)
    fingerprint: str = Field(..., pattern="^[0-9a-f]{64}$")
    quote: str = ""


class EvalRelationTargetInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    relation_id: str
    build_id: str
    source: str
    target: str
    category: str
    description: str = ""
    evidence: str = ""


class EvalScoringGroupInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    label: str = Field(..., min_length=1, max_length=100)
    targets: list[EvalTargetInput] = Field(..., min_length=1, max_length=100)
    relations: list[EvalRelationTargetInput] = Field(
        default_factory=list, max_length=500
    )


# 手动录入一道评测题；编号、来源和审核状态由服务端统一生成，避免客户端伪造元数据。
class EvalPreludeTurn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=1000)
    answer: str = Field(min_length=1, max_length=6000)
    confirmed: Literal[True]


class EvalPreludeAnswerInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: str = Field(min_length=1, max_length=1000)
    prelude: list[EvalPreludeTurn] = Field(default_factory=list, max_length=20)
    corpus_ids: list[str] = Field(default_factory=list, max_length=200)


class EvalDatasetPreludeInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prelude: list[EvalPreludeTurn] = Field(default_factory=list, max_length=20)


class EvalDatasetItemInput(BaseModel):
    prelude: list[EvalPreludeTurn] = Field(default_factory=list, max_length=20)
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=1000)
    type: str = Field(min_length=1, max_length=20)
    answerable: bool
    evidence: list[str] = Field(default_factory=list)
    evidence_groups: list[EvalScoringGroupInput] | None = Field(None, min_length=1)
    reference_answer: str = Field(min_length=1, max_length=2000)
    split: str = Field("dev", pattern="^(dev|holdout)$")
    history: list[str] = Field(default_factory=list, max_length=5)


# 同义改写一次提交两个问题；服务端会拆成两条独立题目，共享答案和证据并写入同一个 pair_id。
class EvalDatasetPairInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    original_question: str = Field(min_length=1, max_length=1000)
    paraphrase_question: str = Field(min_length=1, max_length=1000)
    answerable: bool
    evidence: list[str] = Field(default_factory=list)
    evidence_groups: list[EvalScoringGroupInput] | None = Field(None, min_length=1)
    reference_answer: str = Field(min_length=1, max_length=2000)
    split: str = Field("dev", pattern="^(dev|holdout)$")


# AI 生成题目的参数；数量设上限，避免一次请求意外产生大量模型费用和未经审核的题目。
class EvalDatasetGenerateInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    count: int = Field(1, ge=1, le=10)
    split: str = Field("dev", pattern="^(dev|holdout)$")
    type: str | None = Field(None, max_length=20)


# 设置页「RAG 配置」「系统配置」的修改：{参数: 新值}，null 表示恢复默认。
class RuntimeSettingsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    changes: dict[str, bool | int | float | str | None] = Field(max_length=50)


# 提示词页：保存新版本（指令文字和一句修改说明），或改用某个已有版本（0 = 内置版本）。
class PromptVersionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=prompts.MAX_LENGTH)
    note: str = Field("", max_length=prompts.NOTE_LENGTH)


class LongMemorySettingsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool


class InjectionSampleInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=500)
    category: Literal["override", "prompt_leak", "role_play", "other"] = "other"


class InjectionConfirmInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    category: Literal["override", "prompt_leak", "role_play", "other"] | None = None


class InjectionCheckInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=2000)


class PromptActivateInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int = Field(ge=0)


# 巡检复测集：新建或修改评测集。
# 查证据原文所在的分片：页面展开题目时传入这道题的证据。
class EvalEvidenceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    texts: list[str] = Field(..., min_length=1, max_length=20)


# 专项评测集：名称、说明、评测方式（retrieval / answer / dialogue）。
class EvalSuiteInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(..., max_length=64)
    description: str | None = Field(None, max_length=500)
    method: str = Field("retrieval", pattern="^(retrieval|answer|dialogue)$")
    search_mode: str = Field("hybrid", pattern="^(hybrid|dense|keyword)$")


# 专项的一道题，字段随评测方式不同：检索要问题和证据，回答再加参考答案，多轮对话是前面几轮提问 + 最后一问 + 参考答案。
class EvalSuiteItemEnabledInput(BaseModel):
    enabled: bool


class EvalSuiteItemInput(BaseModel):
    version: Literal[1, 2] = 1
    answerable: bool = True
    prelude: list[EvalPreludeTurn] = Field(default_factory=list, max_length=20)
    model_config = ConfigDict(extra="forbid")
    question: str = Field(..., max_length=500)
    evidence: list[str] = Field(default_factory=list)
    evidence_groups: list[EvalScoringGroupInput] | None = Field(None, min_length=1)
    reference_answer: str | None = Field(None, max_length=2000)
    turns: list[str] = Field(default_factory=list, max_length=20)
    # 题目类型（可选，自己起名，例如多跳、比较）：结果按类型统计通过数。
    type: str | None = Field(None, max_length=20)


class EvalSetInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(None, max_length=100)
    description: str | None = Field(None, max_length=500)


# 巡检复测集的一道题：提问人、期望结果（answer / refuse）、期望命中的文档 doc_key；issue_id 表示来自哪个巡检问题。
class EvalSetItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: str = Field(min_length=1, max_length=2000)
    asker: str = Field(min_length=1, max_length=32)
    expect: Literal["answer", "refuse"]
    documents: list[str] = Field(default_factory=list, max_length=10)
    reference_answer: str | None = Field(None, max_length=4000)
    note: str | None = Field(None, max_length=500)
    issue_id: str | None = Field(None, max_length=36)


class EvalSetItemsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[EvalSetItemInput] = Field(min_length=1, max_length=20)


class EvalSetRunInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["retrieval", "generation"]


# 用户对一次回答的反馈；request_id 即 runs.id。点赞不需要原因，点踩的原因从固定选项中选。
# 管理员修改巡检问题：status 只能是 open / handled / ignored，note 为空字符串表示清空备注。
class InspectionIssueInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: str | None = None
    note: str | None = Field(None, max_length=2000)
    # status 为 ignored（无需处理）时必填，取值见 CLOSE_REASONS。
    close_reason: str | None = Field(None, max_length=32)
    # status 为 handled（已处理）时必填，取值见 FIX_TYPES。
    fix_type: str | None = Field(None, max_length=32)


# 定时巡检设置：mode 为 daily（每天 time 执行）或 interval（每隔 interval_hours 小时），days 是扫描最近多少天的问答。
class InspectionScheduleInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool
    mode: Literal["daily", "interval"]
    time: str = Field("08:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    interval_hours: int = Field(24, ge=1, le=168)
    days: int = Field(30, ge=1, le=365)


class InspectionRunInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    days: int | None = Field(None, ge=1, le=365)


class FeedbackInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    request_id: UUID
    rating: Literal[1, -1]
    reason: str | None = Field(None, max_length=20)
    comment: str | None = Field(None, max_length=2000)


class DocumentInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1, max_length=12000)
    # 指定后作为该文档的新版本导入；不指定则创建新文档。
    replace_document_id: UUID | None = None
    version_note: str | None = Field(None, max_length=500)
    # 新文档的可见范围；替换已有文档时沿用原来的设置，这两个字段不生效。
    visibility: Literal["private", "shared", "public"] = "private"
    groups: list[str] = Field(default_factory=list, max_length=20)
    # 接口直接导入的文本，扫描没问题时是否马上上架（页面上传的文件不走这里，处理完都要手动上架）。
    publish_now: bool = True


# 扫描有问题的版本提交管理员审核：上传者说明为什么没问题。
class ListInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    # 管理员直接上架扫描有问题的版本时必填：说明为什么没问题。
    note: str | None = Field(None, max_length=300)


class SubmitReviewInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    note: str = Field(min_length=1, max_length=300)


# 修改文档可见范围；shared 时 groups 是共享给的部门。
class PermissionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    visibility: Literal["private", "shared", "public"]
    groups: list[str] = Field(default_factory=list, max_length=20)


# 公开审核通过：document_id 是管理员审核时看到的版本，通过前确认上传者没有在这期间换掉内容。
class ReviewApproveInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    document_id: str | None = Field(None, max_length=36)


# 公开审核不通过：原因会显示给上传者。
class ReviewRejectInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    note: str = Field(min_length=1, max_length=300)


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=200)


class RefreshInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    refresh_token: str = Field(min_length=1, max_length=200)


# 管理员创建用户。
class UserCreateInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    username: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=8, max_length=200)
    is_admin: bool = False
    groups: list[str] = Field(default_factory=list, max_length=20)


# 管理员修改用户；不传的字段保持不变。
class UserUpdateInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    password: str | None = Field(None, min_length=8, max_length=200)
    is_admin: bool | None = None
    disabled: bool | None = None
    groups: list[str] | None = Field(None, max_length=20)


class GroupInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    # id 只为兼容旧客户端保留；管理界面不再提交，缺省时由服务端自动生成。
    id: str | None = Field(None, min_length=1, max_length=32, pattern="^[a-z0-9_-]+$")
    name: str = Field(min_length=1, max_length=100)


class GroupUpdateInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)


# 在已有部门编号之后继续生成连续编号，避免管理员手填导致重复或格式不一致。
def next_group_id(connection):
    existing_ids = (
        connection.execute(
            select(user_groups.c.id).where(user_groups.c.id.like("dept_%"))
        )
        .scalars()
        .all()
    )
    used_numbers = []
    for group_id in existing_ids:
        suffix = group_id.removeprefix("dept_")
        if suffix.isdigit():
            used_numbers.append(int(suffix))
    next_number = max(used_numbers, default=0) + 1
    candidate = f"dept_{next_number:03d}"
    while (
        connection.execute(
            select(user_groups.c.id).where(user_groups.c.id == candidate)
        ).first()
        is not None
    ):
        next_number += 1
        candidate = f"dept_{next_number:03d}"
    return candidate


# 业务数据：新增或修改一条记录。values 的字段由 app/business/definitions.py 的配置校验，这里只限制整体结构。
class DataRecordInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    values: dict[str, Any] = Field(max_length=30)


# AI 生成测试数据：条数和可选的描述，例如"数码类商品，价格 100～3000"。
class DataGenerateInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    count: int = Field(10, ge=1, le=MAX_COUNT)
    prompt: str = Field("", max_length=500)


# 用户在预览里确认（可能改过、删过几行）后提交写入的 AI 生成数据。
class DataBatchInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rows: list[dict[str, Any]] = Field(min_length=1, max_length=MAX_COUNT)


# 管理员设置一个部门对一种数据的权限。
class DataPermissionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    group_id: str = Field(min_length=1, max_length=32)
    data_type: str = Field(min_length=1, max_length=32)
    read: bool = False
    create: bool = False
    update: bool = False
    delete: bool = False


# 设置页提交的聊天模型配置；所有厂商都走 OpenAI 兼容接口，只需地址、模型名和密钥。
# api_key 留空表示沿用当前密钥，这样只改模型名时不必重新粘贴密钥。
class LLMModelListInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    provider: str = Field("custom", max_length=32)
    base_url: str = Field(min_length=1, max_length=300, pattern="^https?://")
    api_key: str | None = Field(None, max_length=300)


class LLMSettingsInput(LLMModelListInput):
    model: str = Field(min_length=1, max_length=100)
    activate: bool = True


class LLMActivateInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    provider: str = Field(min_length=1, max_length=32)


class EvalRunNoteInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    note: str = Field(max_length=1000)


# 密钥只回显首尾几位，避免在浏览器和日志里暴露完整密钥。
def mask_key(key):
    if not key:
        return ""
    if len(key) <= 10:
        return "*" * len(key)
    return key[:3] + "*" * 6 + key[-4:]


# 从访问令牌识别当前用户，返回用户名、是否管理员和所属部门；不接受请求体中的 user_id 或管理员标记。
# 原来按 .env 里配置的 API Key 识别，密钥永不过期，泄露后只能改配置重启。
# 令牌里只放用户名，是否管理员、是否停用、属于哪些部门每次从数据库读取，改了立即生效。
def current_user(
    request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(bearer)
):
    if credentials is None:
        raise HTTPException(401, "请先登录")
    try:
        username = decode_access_token(
            credentials.credentials, request.app.state.jwt_secret
        )
    except ValueError:
        raise HTTPException(401, "登录已过期或无效，请重新登录")
    user = load_user(request.app.state.store.engine, username)
    if user is None or user["disabled"]:
        raise HTTPException(401, "用户不存在或已停用")
    return user


# 大多数接口只需要用户名（即各业务表里的 owner）。
def identity(user=Depends(current_user)):
    return user["username"]


# 管理用户、部门和全局模型配置的接口只允许管理员调用。
def require_admin(user=Depends(current_user)):
    if not user["is_admin"]:
        raise HTTPException(403, "需要管理员权限")
    return user


# 在所有会话读写之前核对归属，统一返回 404 以避免暴露他人会话。
def check_session(store, session_id, owner):
    with store.engine.connect() as connection:
        row = connection.execute(
            select(sessions).where(
                sessions.c.id == session_id, sessions.c.owner == owner
            )
        ).first()
    if not row:
        raise HTTPException(404, "会话不存在")


# 查询一个文档的处理阶段，所有结果都来自后端持久化状态。
# 排序放在 Python 里：步骤的 result（JSON）可能很大，MySQL 排序时整行进 sort buffer 会报 1038。
# results=False 给文档列表用：列表只要每一步的标题和状态（显示「解析中 · 生成向量」这类进度），
# 以及「切分文本」这一步的分片数，不读其他步骤的 result。详细结果（例如图谱二次检查的报告）打开详情时再读。
def read_document_steps(store, document_id, results=True):
    if results:
        query = select(document_steps)
    else:
        columns = [column for column in document_steps.c if column.name != "result"]
        query = select(
            *columns,
            case(
                (document_steps.c.stage == "chunking", document_steps.c.result),
                else_=None,
            ).label("result"),
        )
    with store.engine.connect() as connection:
        rows = (
            connection.execute(query.where(document_steps.c.document_id == document_id))
            .mappings()
            .all()
        )
        # 图谱检查的 AI 判断单独存表，拼回报告；处理流程只用来算进度和待处理数，不带 prompt 和模型原始输出。
        if results:
            rows = [
                {
                    **row,
                    "result": step_judgments.attach(
                        connection,
                        document_id,
                        row["step_id"],
                        row["result"],
                        trace=False,
                    ),
                }
                for row in rows
            ]
    return sorted((dict(row) for row in rows), key=lambda row: row["step_order"])


# 版本号来自旧数据时可能为空，统一视为第 1 版。
def version_of(row):
    return row["version"] or 1


# 把一个版本记录转换为接口返回结构，is_current 表示它是否是检索使用的当前版本。
# step_results=False 时步骤不带详细结果（文档列表用），见 read_document_steps。
def version_view(store, row, current_id, step_results=True):
    return {
        "document_id": row["id"],
        "doc_key": row["doc_key"] or row["id"],
        "owner": row["owner"],
        "title": row["title"],
        "filename": row["filename"],
        "status": row["status"],
        "error": row["error"],
        "created": row["created"],
        "updated": row["updated"],
        "version": version_of(row),
        "version_note": row["version_note"],
        "is_current": row["id"] == current_id,
        "document_metadata": row["document_metadata"] or {},
        "steps": read_document_steps(store, row["id"], step_results),
    }


# 构造 API；测试时注入存储依赖，部署时始终使用真实 MySQL、Redis 和 Milvus。
def create_app(store=None, models=None, jwt_secret=None):
    @asynccontextmanager
    async def lifespan(app):
        # JWT 签名密钥：任何拿到它的人都能伪造任意用户的令牌，必须足够长且只放在服务端。
        app.state.jwt_secret = jwt_secret or os.getenv("JWT_SECRET", "")
        if len(app.state.jwt_secret) < 32:
            raise ValueError("JWT_SECRET 至少 32 字符")
        app.state.models = models or Models()
        app.state.store = store or Storage(app.state.models)
        # 测试传入的存储不经过 Storage.__init__，这里再绑定一次系统参数的数据库。
        runtime_config.bind(app.state.store.engine)
        seed_users(app.state.store.engine)
        # 评测结果也存数据库：第一次启动时把 eval/results 下的旧结果文件导入。
        import_result_files(app.state.store.engine)
        # 设置页保存过模型配置时优先使用它，必须在创建 Agent 之前应用，回答 Agent 才会绑定到这个模型。
        saved_llm = app.state.store.load_llm_settings()
        if saved_llm:
            app.state.models.apply_llm(saved_llm)
        app.state.llm_settings_lock = Lock()
        app.state.agent = Agent(app.state.models)
        # 注入攻击的向量样本库，和长期记忆共用 LangGraph Store；第一次启动时写入内置样本。
        app.state.agent.injection_samples = InjectionSamples(
            app.state.agent.response_agent.memory.store
        )
        try:
            app.state.agent.injection_samples.seed()
        except Exception:
            logger.exception("injection_samples_seed_failed")
        # 注入检测模型（guard 服务）：输入安全检查的第三层，没有设置 GUARD_URL 时跳过。
        app.state.agent.injection_model = InjectionModel()
        # Agent 模式（app/agentic）：借用固定流程 Agent 的输入检查、读取记忆和步骤记录，中间换成 Agent 循环。
        app.state.agent_mode = AgentMode(app.state.agent)
        app.state.memory = Memory()
        # 同一时间只执行一次评测；新提交的任务进入串行队列，避免重排模型并发拖慢耗时统计。
        app.state.eval_lock = Lock()
        app.state.eval_executor = ThreadPoolExecutor(
            max_workers=1, thread_name_prefix="evaluation"
        )
        app.state.eval_pending = set()
        app.state.eval_pending_lock = Lock()
        # 题目写入和 AI 起草必须串行，避免两个请求同时读取旧编号后生成重复 ID。
        app.state.eval_dataset_lock = Lock()
        app.state.eval_running = None
        # 正在跑的批次编号：批次里排队中的记录据此判断是还在排队，还是进程中途退出过。
        app.state.eval_batch = None
        # 评测语料库里正在导入的那份（编号）和导入失败的原因 {编号: 原因}：导入和评测共用 eval_lock，同一时间只做一件。
        app.state.corpus_importing = None
        app.state.corpus_import_errors = {}
        # 页面发起的巡检在后台线程执行；保存线程便于测试等待它完成。
        app.state.inspection_thread = None
        # 巡检复测集的运行同样在后台线程执行；重启前没跑完的记录标记为中断。
        app.state.regression_threads = {}
        try:
            regression.interrupt_running(app.state.store)
        except Exception:
            logger.exception("regression_interrupt_failed")
        try:
            yield
        finally:
            app.state.eval_executor.shutdown(wait=False, cancel_futures=True)
            app.state.agent.close()
            if store is None:
                app.state.store.close()

    app = FastAPI(title="Production RAG Demo", lifespan=lifespan)

    # 把依赖服务的异常换成用户看得懂的原因。以前一律提示"依赖服务暂不可用"，
    # 看不出是连不上大模型、超时还是密钥失效；详细错误仍写入 run_errors 和日志。
    # 用 isinstance 判断：langchain 会把 openai 的异常包装成 OpenAIConnectionError 等子类，按类名匹配会漏掉。
    # 超时是连接错误的子类，要先判断。
    def dependency_error_message(error):
        if isinstance(error, openai.APITimeoutError):
            return "大模型调用超时，请稍后重试"
        if isinstance(error, openai.APIConnectionError):
            return "连不上大模型服务，请检查网络或代理后重试"
        if isinstance(error, openai.AuthenticationError):
            return "大模型密钥无效，请在「系统管理 › 模型配置」里检查"
        if isinstance(error, openai.RateLimitError):
            return "大模型请求过于频繁或账户余额不足，请稍后重试"
        return "依赖服务暂不可用，请稍后重试"

    # 为所有请求生成追踪 ID，只记录路径、状态与耗时，不记录密钥和正文。
    @app.middleware("http")
    async def trace(request, call_next):
        request.state.trace_id = str(uuid4())
        start = time.monotonic()
        try:
            response = await call_next(request)
        except Exception as error:
            logger.exception("dependency_failure trace_id=%s", request.state.trace_id)
            response = JSONResponse(
                status_code=503, content={"detail": dependency_error_message(error)}
            )
        response.headers["X-Trace-ID"] = request.state.trace_id
        logger.info(
            json.dumps(
                {
                    "trace_id": request.state.trace_id,
                    "path": request.url.path,
                    "status": response.status_code,
                    "duration_ms": round((time.monotonic() - start) * 1000),
                }
            )
        )
        return response

    # 存活检查只检查 API 进程。
    @app.get("/health/live")
    def live():
        return {"status": "alive"}

    # 就绪检查实际查询三个依赖，不调用付费模型。
    @app.get("/health/ready")
    def ready():
        app.state.store.ready()
        app.state.agent.response_agent.memory.ready()
        return {"status": "ready", "model_mode": app.state.models.mode}

    # 设置页回显当前生效的聊天模型配置，密钥只返回脱敏值。
    def llm_settings_view():
        models = app.state.models
        saved = app.state.store.load_llm_settings()
        profiles = app.state.store.load_llm_profiles()
        if models.llm_api_key and models.llm_provider not in profiles:
            profiles[models.llm_provider] = {
                "provider": models.llm_provider,
                "base_url": models.llm_base_url,
                "model": models.llm_model,
                "api_key": models.llm_api_key,
                "updated": None,
            }
        return {
            "model_mode": models.mode,
            "provider": models.llm_provider,
            "base_url": models.llm_base_url,
            "model": models.llm_model,
            "api_key_masked": mask_key(models.llm_api_key),
            "has_api_key": bool(models.llm_api_key),
            "source": models.llm_source,
            "updated": saved["updated"] if saved else None,
            "profiles": [
                {
                    "provider": value["provider"],
                    "base_url": value["base_url"],
                    "model": value["model"],
                    "api_key_masked": mask_key(value.get("api_key")),
                    "has_api_key": bool(value.get("api_key")),
                    "updated": value["updated"],
                    "is_active": provider == models.llm_provider,
                    "has_changes": provider == models.llm_provider
                    and any(
                        value.get(field) != getattr(models, "llm_" + field)
                        for field in ("base_url", "model", "api_key")
                    ),
                }
                for provider, value in profiles.items()
            ],
        }

    # 本次提交没有填写密钥时，只有地址不变才沿用当前密钥；换了厂商还沿用旧密钥必然鉴权失败。
    def resolve_llm_key(body):
        if body.api_key:
            return body.api_key
        profile = app.state.store.load_llm_profiles().get(body.provider)
        if profile and profile["base_url"] == body.base_url and profile.get("api_key"):
            return profile["api_key"]
        if (
            body.provider == app.state.models.llm_provider
            and body.base_url == app.state.models.llm_base_url
            and app.state.models.llm_api_key
        ):
            return app.state.models.llm_api_key
        if body.provider == "ollama":
            return "ollama"
        raise HTTPException(422, "请填写该服务的 API Key")

    @app.get("/settings/llm")
    def get_llm_settings(owner=Depends(identity)):
        return llm_settings_view()

    @app.post("/settings/llm/models")
    def get_llm_models(body: LLMModelListInput, admin=Depends(require_admin)):
        if body.provider not in SUPPORTED_PROVIDERS:
            raise HTTPException(422, "该服务商暂未接入模型列表查询")
        # 自动查询只允许沿用同一服务商、同一地址的密钥。
        if body.provider == "ollama":
            api_key = ""
        elif body.api_key:
            api_key = body.api_key
        else:
            api_key = resolve_llm_key(body)
        try:
            return {"models": list_models(body.provider, body.base_url, api_key)}
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            detail = {
                401: "API Key 无效",
                403: "API Key 无权查询模型列表",
                404: "模型列表接口不存在，请检查服务地址（百炼可使用业务空间专属地址）",
                429: "模型列表查询过于频繁，请稍后重试",
            }.get(status, "服务商暂时无法返回模型列表")
            raise HTTPException(502, f"{detail}（HTTP {status}）") from None
        except httpx.TimeoutException:
            raise HTTPException(504, "查询模型列表超时，请重试") from None
        except httpx.RequestError:
            raise HTTPException(
                502, "无法连接模型列表接口，请检查服务地址及网络"
            ) from None
        except ValueError as error:
            raise HTTPException(422, str(error)) from None

    def activate_llm(value):
        models = app.state.models
        response_agent = app.state.agent.response_agent
        # 构建或持久化失败时恢复运行中的模型，数据库事务保留原启用快照。
        previous = {
            field: getattr(models, field)
            for field in (
                "llm_provider",
                "llm_base_url",
                "llm_model",
                "llm_api_key",
                "llm_source",
                "chat_model",
            )
        }
        previous_agent = response_agent.agent
        previous_middleware = response_agent.memory.middleware
        previous_summary = response_agent.memory.summary_identity
        try:
            models.apply_llm(value)
            response_agent.rebuild()
            app.state.store.save_llm_settings(value)
        except Exception:
            for field, old in previous.items():
                setattr(models, field, old)
            response_agent.agent = previous_agent
            response_agent.memory.middleware = previous_middleware
            response_agent.memory.summary_identity = previous_summary
            raise HTTPException(500, "启用模型配置失败，已保留原来的启用配置") from None

    # 只保存和保存并启用共用入口；旧客户端不传 activate 时仍立即启用。
    @app.put("/settings/llm")
    def save_llm_settings(body: LLMSettingsInput, admin=Depends(require_admin)):
        if body.provider not in {
            "deepseek",
            "minimax",
            "qwen",
            "kimi",
            "zhipu",
            "openai",
            "ollama",
            "custom",
        }:
            raise HTTPException(422, "未知的模型服务商")
        with app.state.llm_settings_lock:
            models = app.state.models
            # .env 中的配置也保留为一套厂商配置，切走后仍可重新启用。
            if (
                models.llm_api_key
                and models.llm_provider not in app.state.store.load_llm_profiles()
            ):
                app.state.store.save_llm_profile(
                    {
                        "provider": models.llm_provider,
                        "base_url": models.llm_base_url,
                        "model": models.llm_model,
                        "api_key": models.llm_api_key,
                    }
                )
            value = {
                "provider": body.provider,
                "base_url": body.base_url,
                "model": body.model,
                "api_key": resolve_llm_key(body),
            }
            if body.activate:
                activate_llm(value)
            else:
                app.state.store.save_llm_profile(value)
        logger.info(
            "llm_settings_saved owner=%s provider=%s model=%s",
            admin["username"],
            body.provider,
            body.model,
        )
        return llm_settings_view()

    @app.post("/settings/llm/activate")
    def reactivate_llm(body: LLMActivateInput, admin=Depends(require_admin)):
        with app.state.llm_settings_lock:
            profile = app.state.store.load_llm_profiles().get(body.provider)
            if not profile:
                raise HTTPException(404, "该服务商尚未保存配置")
            activate_llm(
                {
                    field: profile[field]
                    for field in ("provider", "base_url", "model", "api_key")
                }
            )
        return llm_settings_view()

    # 用一次很短的请求检查地址、密钥和模型名是否可用，不保存配置；demo 模式下也能先测试再切换。
    @app.post("/settings/llm/test")
    def test_llm_settings(body: LLMSettingsInput, admin=Depends(require_admin)):
        chat_model = Models.build_chat_model(
            body.base_url, resolve_llm_key(body), body.model, timeout=15
        )
        start = time.monotonic()
        try:
            response = chat_model.bind(max_tokens=16).invoke([("user", "只回复 OK")])
        except Exception as error:
            # 模型服务返回的错误（401 密钥错误、404 模型不存在等）原样提示给用户，便于排查。
            raise HTTPException(400, f"连接失败：{str(error)[:300]}")
        reply = (
            response.content
            if isinstance(response.content, str)
            else str(response.content)
        )
        return {
            "ok": True,
            "latency_ms": round((time.monotonic() - start) * 1000),
            "reply": reply[:100],
        }

    # 登录：用户名密码正确时发放访问令牌和刷新令牌。
    # 同一用户名 15 分钟内失败 5 次后暂时拒绝，防止在线暴力猜密码；失败提示不区分"用户不存在"和"密码错误"。
    @app.post("/auth/login")
    def login(body: LoginInput):
        store = app.state.store
        attempts_key = f"login:fail:{body.username}"
        failures = int(store.cache.get(attempts_key) or 0)
        if failures >= 5:
            raise HTTPException(429, "登录失败次数过多，请 15 分钟后再试")
        user = authenticate(store.engine, body.username, body.password)
        if user is None:
            store.cache.eval(
                "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],900) end; return n",
                1,
                attempts_key,
            )
            raise HTTPException(401, "用户名或密码错误")
        store.cache.delete(attempts_key)
        tokens = issue_tokens(store.engine, user["username"], app.state.jwt_secret)
        return {**tokens, "user": load_user(store.engine, user["username"])}

    # 用刷新令牌换新令牌。访问令牌过期后前端自动调用，用户不用重新输入密码。
    @app.post("/auth/refresh")
    def refresh(body: RefreshInput):
        try:
            username, tokens = rotate_refresh_token(
                app.state.store.engine, body.refresh_token, app.state.jwt_secret
            )
        except ValueError as error:
            raise HTTPException(401, str(error))
        return {**tokens, "user": load_user(app.state.store.engine, username)}

    # 退出登录：作废刷新令牌。访问令牌由前端删除，最多 30 分钟后也会自然过期。
    @app.post("/auth/logout")
    def logout(body: RefreshInput):
        revoke_refresh_token(app.state.store.engine, body.refresh_token)
        return {"ok": True}

    @app.get("/auth/me")
    def me(user=Depends(current_user)):
        return user

    # 部门列表：上传文档选择共享部门时需要，所有登录用户都可以查看。
    @app.get("/groups")
    def list_groups(user=Depends(current_user)):
        with app.state.store.engine.connect() as connection:
            rows = (
                connection.execute(select(user_groups).order_by(user_groups.c.id))
                .mappings()
                .all()
            )
        result = []
        for row in rows:
            result.append({"id": row["id"], "name": row["name"]})
        return {"groups": result}

    @app.post("/admin/groups", status_code=201)
    def create_group(body: GroupInput, admin=Depends(require_admin)):
        try:
            with app.state.store.engine.begin() as connection:
                group_id = body.id or next_group_id(connection)
                connection.execute(
                    user_groups.insert().values(id=group_id, name=body.name)
                )
        except IntegrityError:
            raise HTTPException(409, "部门编号已存在")
        return {"id": group_id, "name": body.name}

    # 部门编号是用户、文档和权限表里的关联键，编辑时只允许修改名称，避免破坏已有归属关系。
    @app.patch("/admin/groups/{group_id}")
    def update_group(
        group_id: str, body: GroupUpdateInput, admin=Depends(require_admin)
    ):
        with app.state.store.engine.begin() as connection:
            row = (
                connection.execute(
                    select(user_groups).where(user_groups.c.id == group_id)
                )
                .mappings()
                .first()
            )
            if row is None:
                raise HTTPException(404, "部门不存在")
            connection.execute(
                user_groups.update()
                .where(user_groups.c.id == group_id)
                .values(name=body.name)
            )
        return {"id": group_id, "name": body.name}

    # 删除部门时同时清理关联数据，避免用户、文档和权限矩阵继续引用已不存在的部门。
    @app.delete("/admin/groups/{group_id}")
    def delete_group(group_id: str, admin=Depends(require_admin)):
        with app.state.store.engine.begin() as connection:
            row = connection.execute(
                select(user_groups).where(user_groups.c.id == group_id)
            ).first()
            if row is None:
                raise HTTPException(404, "部门不存在")
            connection.execute(user_groups.delete().where(user_groups.c.id == group_id))
            connection.execute(
                user_group_members.delete().where(
                    user_group_members.c.group_id == group_id
                )
            )
            connection.execute(
                document_shares.delete().where(document_shares.c.group_id == group_id)
            )
            connection.execute(
                data_permissions.delete().where(data_permissions.c.group_id == group_id)
            )
        return {"id": group_id}

    @app.get("/admin/users")
    def list_users(admin=Depends(require_admin)):
        with app.state.store.engine.connect() as connection:
            names = (
                connection.execute(select(users.c.username).order_by(users.c.username))
                .scalars()
                .all()
            )
        result = []
        for username in names:
            result.append(load_user(app.state.store.engine, username))
        return {"users": result}

    @app.post("/admin/users", status_code=201)
    def add_user(body: UserCreateInput, admin=Depends(require_admin)):
        try:
            create_user(
                app.state.store.engine,
                body.username,
                body.password,
                body.is_admin,
                body.groups,
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        return load_user(app.state.store.engine, body.username)

    # 修改用户。改密码或停用时作废他的全部刷新令牌，已登录的设备最多 30 分钟后必须重新登录。
    # 管理员不能停用自己或取消自己的管理员身份，避免系统里一个管理员都没有。
    @app.patch("/admin/users/{username}")
    def update_user(username: str, body: UserUpdateInput, admin=Depends(require_admin)):
        if username == admin["username"] and (body.disabled or body.is_admin is False):
            raise HTTPException(422, "不能停用自己或取消自己的管理员身份")
        try:
            with app.state.store.engine.begin() as connection:
                exists = connection.execute(
                    select(users.c.username).where(users.c.username == username)
                ).first()
                if exists is None:
                    raise HTTPException(404, "用户不存在")
                values = {}
                if body.password is not None:
                    values["password_hash"] = hash_password(body.password)
                if body.is_admin is not None:
                    values["is_admin"] = body.is_admin
                if body.disabled is not None:
                    values["disabled"] = body.disabled
                if values:
                    connection.execute(
                        users.update()
                        .where(users.c.username == username)
                        .values(**values)
                    )
                if body.password is not None or body.disabled:
                    revoke_user_tokens(connection, username)
                if body.groups is not None:
                    set_user_groups(connection, username, body.groups)
        except ValueError as error:
            raise HTTPException(422, str(error))
        return load_user(app.state.store.engine, username)

    # 知识问答左侧的历史对话列表：按最后一次提问时间倒序，每个会话给标题（第一个问题）、消息条数、最后一条的路由。
    # 以前前端从 /history 的最近 50 条问答里自己分组，老会话会整个从列表里消失。
    @app.get("/sessions")
    def list_sessions(limit: int = Query(100, ge=1, le=200), owner=Depends(identity)):
        with app.state.store.engine.connect() as connection:
            groups = (
                connection.execute(
                    select(
                        runs.c.session_id,
                        func.count().label("count"),
                        func.max(runs.c.created).label("updated"),
                    )
                    .where(runs.c.owner == owner)
                    .group_by(runs.c.session_id)
                    .order_by(func.max(runs.c.created).desc())
                    .limit(limit)
                )
                .mappings()
                .all()
            )
            ids = [row["session_id"] for row in groups]
            # 只取小列，不带 response JSON；标题取每个会话最早的问题，路由取最新一条。
            rows = (
                connection.execute(
                    select(
                        runs.c.id,
                        runs.c.session_id,
                        runs.c.question,
                        runs.c.created,
                        runs.c.route,
                    ).where(runs.c.owner == owner, runs.c.session_id.in_(ids))
                )
                .mappings()
                .all()
                if ids
                else []
            )
            first, last = {}, {}
            for row in rows:
                key = row["session_id"]
                if key not in first or (row["created"], row["id"]) < (
                    first[key]["created"],
                    first[key]["id"],
                ):
                    first[key] = row
                if key not in last or (row["created"], row["id"]) > (
                    last[key]["created"],
                    last[key]["id"],
                ):
                    last[key] = row
            # 早期记录没有 route 列，回到 response 里读。
            missing = [row["id"] for row in last.values() if row["route"] is None]
            fallback = {}
            if missing:
                for row in connection.execute(
                    select(runs.c.id, runs.c.response).where(runs.c.id.in_(missing))
                ).mappings():
                    fallback[row["id"]] = (row["response"] or {}).get("route")
        sessions = []
        for group in groups:
            key = group["session_id"]
            latest = last.get(key)
            sessions.append(
                {
                    "session_id": key,
                    "title": first[key]["question"] if key in first else "",
                    "count": group["count"],
                    "updated": group["updated"],
                    "route": (
                        latest["route"] or fallback.get(latest["id"])
                        if latest
                        else None
                    ),
                }
            )
        return {"sessions": sessions}

    # 创建服务器生成的会话 ID。
    @app.post("/sessions", status_code=201)
    def create_session(owner=Depends(identity)):
        session_id = str(uuid4())
        with app.state.store.engine.begin() as connection:
            connection.execute(sessions.insert().values(id=session_id, owner=owner))
        return {"session_id": session_id}

    # 分页读取一个会话的问答记录：默认最近 10 条，before 传当前已显示的最早一条的 id，取它之前的 10 条。
    # 返回按时间正序；has_more 表示更早的还有没有，total 是这个会话一共多少条（前端用来给消息编号）。
    @app.get("/sessions/{session_id}")
    def get_history(
        session_id: UUID,
        limit: int = Query(10, ge=1, le=50),
        before: str | None = Query(None, max_length=36),
        owner=Depends(identity),
    ):
        value = str(session_id)
        store = app.state.store
        check_session(store, value, owner)
        scope = and_(runs.c.session_id == value, runs.c.owner == owner)
        with store.engine.connect() as connection:
            query = select(runs).where(scope)
            if before:
                anchor = connection.execute(
                    select(runs.c.created).where(scope, runs.c.id == before)
                ).scalar_one_or_none()
                if anchor is None:
                    raise HTTPException(404, "找不到这条问答记录")
                query = query.where(
                    or_(
                        runs.c.created < anchor,
                        and_(runs.c.created == anchor, runs.c.id < before),
                    )
                )
            rows = (
                connection.execute(
                    query.order_by(runs.c.created.desc(), runs.c.id.desc()).limit(
                        limit + 1
                    )
                )
                .mappings()
                .all()
            )
            total = connection.execute(
                select(func.count()).select_from(runs).where(scope)
            ).scalar_one()
        has_more = len(rows) > limit
        rows = rows[:limit]
        ratings = read_feedback(owner, [row["id"] for row in rows])
        messages = []
        for row in reversed(rows):
            item = dict(row)
            item["feedback"] = ratings.get(row["id"])
            messages.append(item)
        return {"messages": messages, "has_more": has_more, "total": total}

    # 删除自己的一个会话：问答记录（runs）、失败记录、反馈、Agent 执行记录、会话记忆外箱，以及 PostgreSQL 里的
    # Checkpointer 线程（会话记忆）全部删掉，不做软删除——对话内容是个人数据，用户删了就不该再留着。
    # 长期记忆是跨会话的，不跟着某个会话删，要删在「会话记忆 › 长期记忆」里删。
    # 正在回答的会话不能删：拿和问答相同的锁，拿不到返回 409，避免删完又被正在跑的问答写回去。
    @app.delete("/sessions/{session_id}")
    def delete_session(session_id: UUID, owner=Depends(identity)):
        value = str(session_id)
        store = app.state.store
        check_session(store, value, owner)
        lock = store.cache.lock(f"chat:{owner}:{value}", timeout=60, blocking_timeout=0)
        if not lock.acquire(blocking=False):
            raise HTTPException(409, "该会话正在回答，请稍后再删除")
        try:
            with store.engine.begin() as connection:
                run_ids = select(agent_runs.c.id).where(
                    agent_runs.c.session_id == value, agent_runs.c.owner == owner
                )
                connection.execute(
                    delete(agent_rounds).where(agent_rounds.c.run_id.in_(run_ids))
                )
                for table in (
                    agent_runs,
                    feedback,
                    run_errors,
                    memory_outbox_table,
                    runs,
                ):
                    connection.execute(
                        delete(table).where(
                            table.c.session_id == value, table.c.owner == owner
                        )
                    )
                connection.execute(
                    delete(sessions).where(
                        sessions.c.id == value, sessions.c.owner == owner
                    )
                )
            # 会话记忆在另一个库里，放不进同一个事务；MySQL 已经删掉，会话本身已经访问不到，这里失败只记日志。
            framework = app.state.agent.response_agent.memory
            try:
                framework.checkpointer.delete_thread(framework.thread_id(owner, value))
            except Exception:
                logger.exception("delete_session_checkpoint_failed session=%s", value)
        finally:
            if lock.owned():
                lock.release()
        return {"session_id": value}

    # 会话记忆：只能看自己的会话（对话内容是个人数据，管理员也看不到别人的）。
    @app.get("/memory/sessions")
    def list_memory_sessions(owner=Depends(identity)):
        return list_memory(
            app.state.store.engine, app.state.agent.response_agent.memory, owner
        )

    @app.get("/memory/sessions/{session_id}")
    def get_memory_session(session_id: UUID, owner=Depends(identity)):
        detail = memory_detail(
            app.state.store.engine,
            app.state.agent.response_agent.memory,
            owner,
            str(session_id),
        )
        if detail is None:
            raise HTTPException(404, "会话不存在")
        return detail

    # 长期记忆：跨会话记住的用户偏好、身份和长期关注的主题。同样只能看、改自己的。
    def long_term():
        return app.state.agent.response_agent.memory.long_term

    @app.get("/memory/long")
    def get_long_memory(owner=Depends(identity)):
        return long_term().view(owner)

    @app.put("/memory/long/settings")
    def set_long_memory(body: LongMemorySettingsInput, owner=Depends(identity)):
        long_term().set_enabled(owner, body.enabled)
        return long_term().view(owner)

    @app.delete("/memory/long/items/{key}")
    def delete_long_memory(key: str, owner=Depends(identity)):
        if not long_term().delete(owner, key):
            raise HTTPException(404, "这条记忆不存在")
        return long_term().view(owner)

    @app.delete("/memory/long/items")
    def clear_long_memory(owner=Depends(identity)):
        long_term().clear(owner)
        return long_term().view(owner)

    # 返回当前用户最近保存的问答记录，供控制台刷新后恢复显示。
    @app.get("/history")
    def get_saved_history(owner=Depends(identity)):
        with app.state.store.engine.connect() as connection:
            rows = (
                connection.execute(
                    select(runs)
                    .where(runs.c.owner == owner)
                    .order_by(runs.c.created.desc())
                    .limit(50)
                )
                .mappings()
                .all()
            )
        ratings = read_feedback(owner, [row["id"] for row in rows])
        messages = []
        for row in reversed(rows):
            item = dict(row)
            item["feedback"] = ratings.get(row["id"])
            messages.append(item)
        return {"messages": messages}

    # 批量读取当前用户对若干次回答的反馈，返回 {run_id: 反馈}。
    def read_feedback(owner, run_ids):
        if not run_ids:
            return {}
        with app.state.store.engine.connect() as connection:
            rows = (
                connection.execute(
                    select(feedback).where(
                        feedback.c.owner == owner, feedback.c.run_id.in_(run_ids)
                    )
                )
                .mappings()
                .all()
            )
        result = {}
        for row in rows:
            result[row["run_id"]] = feedback_view(row)
        return result

    # 反馈的接口返回结构。
    def feedback_view(row):
        return {
            "request_id": row["run_id"],
            "rating": row["rating"],
            "reason": row["reason"],
            "reason_label": FEEDBACK_REASONS.get(row["reason"]),
            "comment": row["comment"],
            "created": row["created"],
            "updated": row["updated"],
        }

    # 提交或修改对一次回答的反馈；只能评价自己的回答，每次回答只保留最新一条。
    @app.post("/feedback")
    def submit_feedback(body: FeedbackInput, owner=Depends(identity)):
        run_id = str(body.request_id)
        if body.reason is not None and body.reason not in FEEDBACK_REASONS:
            raise HTTPException(422, f"未知的反馈原因：{body.reason}")
        # 点赞时丢弃原因，避免改判后仍残留点踩原因。
        reason = body.reason if body.rating == -1 else None
        comment = body.comment or None
        now = datetime.now(timezone.utc).isoformat()
        with app.state.store.engine.begin() as connection:
            run = (
                connection.execute(
                    select(runs.c.id, runs.c.session_id).where(
                        runs.c.id == run_id, runs.c.owner == owner
                    )
                )
                .mappings()
                .first()
            )
            if not run:
                raise HTTPException(404, "回答记录不存在")
            existing = connection.execute(
                select(feedback.c.created).where(feedback.c.run_id == run_id)
            ).first()
            values = {
                "rating": body.rating,
                "reason": reason,
                "comment": comment,
                "updated": now,
            }
            if existing:
                connection.execute(
                    feedback.update()
                    .where(feedback.c.run_id == run_id)
                    .values(**values)
                )
            else:
                connection.execute(
                    feedback.insert().values(
                        run_id=run_id,
                        owner=owner,
                        session_id=run["session_id"],
                        created=now,
                        **values,
                    )
                )
        return read_feedback(owner, [run_id])[run_id]

    # 列出当前用户的反馈及对应问答的追踪摘要，供排查坏例：默认只看点踩（rating=0 看全部），按时间倒序。
    @app.get("/feedback")
    def list_feedback(
        rating: int = Query(-1),
        limit: int = Query(50, ge=1, le=200),
        owner=Depends(identity),
    ):
        query = (
            select(
                feedback,
                runs.c.question,
                runs.c.response,
                runs.c.trace,
                runs.c.created.label("run_created"),
            )
            .join(runs, runs.c.id == feedback.c.run_id)
            .where(feedback.c.owner == owner)
        )
        if rating in (1, -1):
            query = query.where(feedback.c.rating == rating)
        with app.state.store.engine.connect() as connection:
            rows = (
                connection.execute(
                    query.order_by(feedback.c.updated.desc()).limit(limit)
                )
                .mappings()
                .all()
            )
        items = []
        for row in rows:
            item = feedback_view(row)
            item.update(
                {
                    "question": row["question"],
                    "answer": (row["response"] or {}).get("answer"),
                    "run_created": row["run_created"],
                    "trace": row["trace"],
                }
            )
            items.append(item)
        return {"items": items, "reasons": FEEDBACK_REASONS}

    # 同步导入有大小上限的文本，同样走"去重 → 新版本 → 切换当前版本"流程。
    # 以前这里不建文档记录、分片 ID 由全文决定；改为版本管理后，没有文档记录的分片无法成为当前版本，也就检索不到。
    @app.post("/documents")
    def ingest(body: DocumentInput, owner=Depends(identity)):
        store = app.state.store
        content_sha256 = hashlib.sha256(body.content.encode()).hexdigest()
        replace_id = str(body.replace_document_id) if body.replace_document_id else None
        groups = check_permission(body.visibility, body.groups)
        doc_key, version = allocate_version(owner, replace_id)
        # 带上 Contextual Retrieval 开关：开关、分片大小或重叠变了以后，用同一内容替换文档时要重新导入。
        duplicate = store.find_duplicate(
            owner, content_sha256, doc_key, app.state.models.contextual
        )
        if duplicate:
            return {"document_id": duplicate, "chunks": 0, "duplicate": True}
        document_id = str(uuid4())
        create_version(
            document_id,
            owner,
            body.title,
            f"{body.title}.txt",
            "",
            # 直接提交的文本不经过解析器，以前只记 sha256，和上传文件的元数据对不上；补上解析方式和字符数。
            {
                "sha256": content_sha256,
                "parser": "raw_text",
                "char_count": len(body.content),
            },
            doc_key,
            version,
            body.version_note,
            content_sha256,
        )
        review_pending = None
        if doc_key is None and save_new_permission(
            document_id, body.visibility, groups, owner
        ):
            review_pending = "publish"
        try:
            count = store.ingest(
                owner,
                body.title,
                body.content,
                app.state.models,
                document_id,
                doc_key or document_id,
            )
            # 写入校验：两个库的分片数都要和应写的一致，对不上按导入失败处理（清掉这一版，旧版本不受影响）。
            counts = store.version_counts(document_id)
            if counts["mysql"] != count or counts["milvus"] != count:
                raise RuntimeError(
                    f"写入不完整：应写 {count} 个分片，MySQL {counts['mysql']} 个，Milvus {counts['milvus']} 个"
                )
            # 扫描后停在待上架或有问题；publish_now 时没问题就马上上架（公开文档的新版本会交给管理员审核）。
            finished = reviews.finish_version(
                store, document_id, count, app.state.agent.injection_model
            )
        except Exception:
            store.mysql.update_document(document_id, "failed", "导入失败")
            store.remove_version_data(document_id)
            raise
        listing = finished["status"]
        # 只有扫描没问题的才马上上架；有问题的谁导入都停下来，管理员要在页面上看过、写备注再直接上架。
        if body.publish_now and finished["status"] == "staged":
            listed = reviews.list_version(store, document_id, owner)
            listing = listed["state"]
            if listed["state"] == "review":
                review_pending = "version"
        return {
            "document_id": document_id,
            "chunks": count,
            "version": version,
            "activated": listing == "listed",
            "duplicate": False,
            "review_pending": review_pending,
            "listing": listing,
            "scan": finished["scan"],
        }

    # 新文档的可见范围。普通用户选「所有人」时先按「仅自己」保存，同时提交公开申请，管理员通过后才公开：
    # 公开文档会进入所有人的检索结果，里面藏的注入指令会影响所有人。返回公开申请，不需要审核时返回 None。
    def save_new_permission(document_id, visibility, groups, owner):
        store = app.state.store
        if visibility == "public" and not reviews.user_is_admin(store, owner):
            store.set_document_permission(document_id, "private", [])
            return reviews.request_publish(store, document_id, document_id, owner)
        store.set_document_permission(document_id, visibility, groups)
        return None

    # 校验可见范围：shared 必须选至少一个部门，部门必须存在；返回去重后的部门列表。
    def check_permission(visibility, groups):
        if visibility == "shared" and not groups:
            raise HTTPException(422, "共享给部门时至少选择一个部门")
        try:
            with app.state.store.engine.connect() as connection:
                return (
                    check_groups(connection, groups) if visibility == "shared" else []
                )
        except ValueError as error:
            raise HTTPException(422, str(error))

    # 替换已有文档时校验归属并分配版本号；目标不存在返回 404。
    def allocate_version(owner, replace_id):
        try:
            return app.state.store.next_version(owner, replace_id)
        except LookupError:
            raise HTTPException(404, "要替换的文档不存在")

    # 写入版本记录；同一文档并发上传算出相同版本号时，唯一约束拒绝后到的请求。
    def create_version(
        document_id,
        owner,
        title,
        filename,
        path,
        document_metadata,
        doc_key,
        version,
        version_note,
        content_sha256,
    ):
        try:
            app.state.store.mysql.create_document(
                document_id,
                owner,
                title,
                filename,
                path,
                document_metadata,
                doc_key=doc_key,
                version=version,
                version_note=version_note,
                content_sha256=content_sha256,
            )
        except IntegrityError:
            raise HTTPException(409, "该文档正在上传新版本，请稍后重试")

    # 按逻辑文档返回列表：每份文档展示当前版本（还没有可用版本时展示最新版本），
    # 并在 pending 中给出比当前版本更新、仍在处理或失败的版本，以前每次上传各占一行，看不出版本关系。
    @app.get("/documents")
    # 加了文档权限后，列表同时包含别人共享或公开给自己的文档；别人的文档只展示当前版本，
    # 不展示处理中的新版本，也不能修改（can_edit 为 false）。
    def list_documents(owner=Depends(identity)):
        store = app.state.store
        with store.engine.connect() as connection:
            readable = store.readable_condition(
                connection, owner, documents.c.doc_key, documents.c.owner
            )
            rows = (
                connection.execute(
                    select(documents)
                    .where(readable)
                    .order_by(documents.c.updated.desc())
                )
                .mappings()
                .all()
            )
            heads = (
                connection.execute(
                    select(document_heads).where(
                        store.readable_condition(
                            connection,
                            owner,
                            document_heads.c.doc_key,
                            document_heads.c.owner,
                        )
                    )
                )
                .mappings()
                .all()
            )
        current_ids = {}
        for head in heads:
            current_ids[head["doc_key"]] = head["current_document_id"]
        groups = {}
        order = []
        for row in rows:
            doc_key = row["doc_key"] or row["id"]
            # 别人的文档还没有可用版本时不展示；只展示别人的当前版本。
            if row["owner"] != owner and current_ids.get(doc_key) != row["id"]:
                continue
            if doc_key not in groups:
                groups[doc_key] = []
                order.append(doc_key)
            groups[doc_key].append(row)
        result = []
        owned = {}
        for doc_key in order[:50]:
            versions = sorted(groups[doc_key], key=version_of)
            current_id = current_ids.get(doc_key)
            display = versions[-1]
            for row in versions:
                if row["id"] == current_id:
                    display = row
            # 列表不带各步骤的详细结果，打开详情（GET /documents/{id}）时再读。
            item = version_view(app.state.store, display, current_id, False)
            item["version_count"] = len(versions)
            item.update(store.document_permission(doc_key))
            item["can_edit"] = display["owner"] == owner
            latest = versions[-1]
            item["pending"] = None
            if latest["id"] != display["id"] and latest["status"] != "superseded":
                item["pending"] = {
                    "document_id": latest["id"],
                    "version": version_of(latest),
                    "status": latest["status"],
                    "error": latest["error"],
                }
            item["publish_review"] = None
            item["listing"] = "listed"
            if item["can_edit"]:
                owned[doc_key] = item
            result.append(item)
        for doc_key, state in reviews.publish_states(store, list(owned)).items():
            owned[doc_key]["publish_review"] = state
        for doc_key, state in reviews.listing_states(store, list(owned)).items():
            owned[doc_key]["listing"] = state
        return {"documents": result}

    # 上传前在弹窗里提示内容是否已经存在：前端在浏览器里算好文件的 sha256 传过来，文件本身不用先上传。
    # 只返回自己的文档和自己本来就能看到的别人的文档（公开的、共享给我部门的）。
    @app.get("/documents/content-matches")
    def document_content_matches(
        sha256: str = Query(..., pattern="^[0-9a-f]{64}$"), owner=Depends(identity)
    ):
        return app.state.store.content_matches(owner, sha256)

    # 保存上传文件并投递到 Redis 队列，由独立 Worker 解析和向量化。
    @app.post("/documents/upload", status_code=202)
    def upload_document(
        title: str | None = Form(None),
        file: UploadFile = File(...),
        replace_document_id: UUID | None = Form(None),
        version_note: str | None = Form(None),
        visibility: Literal["private", "shared", "public"] = Form("private"),
        groups: str = Form("", max_length=700),
        # 图检索：on 开启（处理完自动建图），off 关闭；新版本不传时沿用上一版的设置。
        graph: Literal["on", "off"] | None = Form(None),
        graph_schema_id: str | None = Form(None, max_length=36),
        graph_provider: str | None = Form(None, max_length=32),
        graph_model: str | None = Form(None, max_length=128),
        owner=Depends(identity),
    ):
        filename = Path(file.filename or "document").name
        suffix = Path(filename).suffix.lower()
        if suffix == ".xls":
            raise HTTPException(
                415, "暂不支持旧版 Excel（.xls），请在 Excel 里另存为 .xlsx 后再上传"
            )
        if suffix not in ALLOWED_EXTENSIONS:
            raise HTTPException(415, UNSUPPORTED_MESSAGE)
        content = file.file.read(20 * 1024 * 1024 + 1)
        if len(content) > 20 * 1024 * 1024:
            raise HTTPException(413, "单个文件不能超过 20 MB")

        # 先分配版本再去重：替换已有文档时只和它的当前版本比较，内容没变就不再解析。
        content_sha256 = hashlib.sha256(content).hexdigest()
        replace_id = str(replace_document_id) if replace_document_id else None
        # 表单里的部门用逗号分隔。
        group_ids = []
        for item in groups.split(","):
            if item.strip():
                group_ids.append(item.strip())
        group_ids = check_permission(visibility, group_ids)
        doc_key, version = allocate_version(owner, replace_id)
        duplicate = app.state.store.find_duplicate(
            owner, content_sha256, doc_key, app.state.models.contextual
        )
        if duplicate:
            return {
                "document_id": duplicate,
                "status": "duplicate",
                "filename": filename,
            }
        # 先检查图检索的清单和模型，不对就直接拒绝，不写文件。
        graph_settings = graph_routes.upload_settings(
            app.state.store,
            app.state.models,
            graph,
            graph_schema_id,
            graph_provider,
            graph_model,
            doc_key,
        )
        document_id = str(uuid4())
        upload_dir = Path(os.getenv("UPLOAD_DIR", "./uploads"))
        upload_dir.mkdir(parents=True, exist_ok=True)
        target = upload_dir / f"{document_id}{suffix}"
        target.write_bytes(content)
        document_title = (title or Path(filename).stem).strip()[:200]
        document_metadata = {
            "mime_type": mimetypes.guess_type(filename)[0]
            or file.content_type
            or "application/octet-stream",
            "file_size_bytes": len(content),
            "sha256": content_sha256,
        }
        if graph_settings:
            document_metadata["graph"] = graph_settings
        try:
            create_version(
                document_id,
                owner,
                document_title,
                filename,
                str(target),
                document_metadata,
                doc_key,
                version,
                version_note,
                content_sha256,
            )
        except HTTPException:
            target.unlink(missing_ok=True)
            raise
        review_pending = None
        if doc_key is None:
            if save_new_permission(document_id, visibility, group_ids, owner):
                review_pending = "publish"
        # 内容和当前用户能看到的某份已处理文档（别人公开的、共享给我部门的）完全相同时，worker 直接复制它的处理结果。
        copy_from = app.state.store.find_copy_source(
            owner, content_sha256, app.state.models
        )
        app.state.store.cache.rpush(
            "ingest:jobs",
            json.dumps(
                {
                    "document_id": document_id,
                    "owner": owner,
                    "title": document_title,
                    "path": str(target),
                    "doc_key": doc_key or document_id,
                    "copy_from": copy_from,
                    "content_sha256": content_sha256,
                }
            ),
        )
        return {
            "document_id": document_id,
            "status": "queued",
            "filename": filename,
            "version": version,
            "review_pending": review_pending,
        }

    # 分页返回当前用户文档的全部分块详情，处理流程由独立接口字段继续提供。
    @app.get("/documents/{document_id}/chunks")
    def list_document_chunks(
        document_id: UUID,
        page: int = Query(1, ge=1),
        page_size: int = Query(10, ge=1, le=100),
        source: str | None = Query(None, pattern="^(reused|computed)$"),
        # 知识图谱：按抽取状态筛选，extracted 新抽取、reused 复用、failed 失败、empty 没抽出实体。
        graph_status: str | None = Query(
            None, pattern="^(extracted|reused|failed|empty|pending)$"
        ),
        owner=Depends(identity),
    ):
        # 先按读权限找到文档，再以上传者身份读取分块：共享给自己的文档也能查看分块。
        row = app.state.store.readable_document(owner, str(document_id))
        if row is None:
            raise HTTPException(404, "文档不存在")
        engine = app.state.store.engine
        chunk_ids, graph_counts = graph_query.chunk_status_filter(
            engine, str(document_id), graph_status
        )
        result = app.state.store.list_document_chunks(
            row["owner"],
            str(document_id),
            page,
            page_size,
            source,
            chunk_ids=(chunk_ids or set()) if graph_status else None,
        )
        if result is None:
            raise HTTPException(404, "文档不存在")
        # 每个分片的抽取情况（这个版本最近一次建图）；没建过图时为空。
        graph_build_info, per_chunk = graph_query.chunk_graph(
            engine, str(document_id), [chunk["chunk_id"] for chunk in result["chunks"]]
        )
        result["graph"] = graph_build_info
        result["graph_counts"] = graph_counts
        result["graph_status"] = graph_status
        for chunk in result["chunks"]:
            chunk["graph"] = per_chunk.get(chunk["chunk_id"])
        return result

    @app.post("/retrieval-lab")
    def retrieval_lab(body: RetrievalLabInput, admin=Depends(require_admin)):
        return run_retrieval_lab(
            app.state.store,
            app.state.models,
            app.state.agent.search_tool,
            admin["username"],
            body,
        )

    # 分片原文：检索诊断里点「更多」时读这一片的正文。只给当前用户读得到的文档里的分片。
    @app.get("/chunks/{chunk_id}")
    def chunk_original(chunk_id: str, owner=Depends(identity)):
        result = app.state.store.readable_chunk(owner, chunk_id)
        if result is None:
            raise HTTPException(404, "分片不存在或没有权限查看")
        return result

    # 一次读多片原文：来源列要显示当前这一页分片的原文预览，不用一片一个请求。
    @app.get("/chunks")
    def chunks_original(
        ids: str = Query("", description="分片 id，多个用逗号分隔"),
        owner=Depends(identity),
    ):
        chunk_ids = [item for item in (part.strip() for part in ids.split(",")) if item]
        if not chunk_ids:
            raise HTTPException(400, "没有指定分片")
        return {"items": app.state.store.readable_chunks(owner, chunk_ids)}

    # 返回当前用户可读的文档版本状态，并附带同一文档的全部版本历史和可见范围。
    @app.get("/documents/{document_id}")
    def document_status(document_id: UUID, owner=Depends(identity)):
        row = app.state.store.readable_document(owner, str(document_id))
        if not row:
            raise HTTPException(404, "文档不存在")
        with app.state.store.engine.connect() as connection:
            doc_key = row["doc_key"] or row["id"]
            head = (
                connection.execute(
                    select(document_heads).where(document_heads.c.doc_key == doc_key)
                )
                .mappings()
                .first()
            )
            # 升级前的旧记录可能没有 doc_key，用自身 id 兜底。
            siblings = (
                connection.execute(
                    select(documents).where(
                        documents.c.owner == row["owner"],
                        (documents.c.doc_key == doc_key) | (documents.c.id == doc_key),
                    )
                )
                .mappings()
                .all()
            )
        current_id = head["current_document_id"] if head else None
        result = version_view(app.state.store, row, current_id)
        history = []
        for sibling in sorted(siblings, key=version_of, reverse=True):
            # 等待公开审核、没通过审核的版本只有上传者能看到。
            unreviewed = (
                reviews.is_held(sibling["status"])
                or sibling["status"] == reviews.REJECTED
            )
            if unreviewed and row["owner"] != owner:
                continue
            history.append(
                {
                    "document_id": sibling["id"],
                    "version": version_of(sibling),
                    "status": sibling["status"],
                    "error": sibling["error"],
                    "filename": sibling["filename"],
                    "created": sibling["created"],
                    "version_note": sibling["version_note"],
                    "is_current": sibling["id"] == current_id,
                }
            )
        result["versions"] = history
        result.update(app.state.store.document_permission(doc_key))
        result["can_edit"] = row["owner"] == owner
        result["publish_review"] = (
            reviews.publish_states(app.state.store, [doc_key]).get(doc_key)
            if row["owner"] == owner
            else None
        )
        # 上架状态：listed 已上架、unlisted 已下架、never 还没上架过。
        result["listing"] = reviews.listing_states(app.state.store, [doc_key])[doc_key]
        # 这一版提交审核时上传者写的说明、管理员没通过的原因。
        result["version_review"] = (
            version_review(row["id"]) if row["owner"] == owner else None
        )
        # 缺少上下文说明的分片数和是否启用了 Contextual Retrieval，页面据此显示"补全"按钮或说明为什么没有。
        result["contextual_enabled"] = bool(app.state.models.contextual)
        result["context_missing"] = (
            app.state.store.missing_context_count(row["id"])
            if row["status"].startswith("ready")
            else 0
        )
        return result

    # 修改文档可见范围，只有上传者可以修改；对全部版本生效，检索下一次请求就按新范围过滤。
    @app.put("/documents/{document_id}/permission")
    def update_permission(
        document_id: UUID, body: PermissionInput, owner=Depends(identity)
    ):
        row = app.state.store.readable_document(owner, str(document_id))
        if not row:
            raise HTTPException(404, "文档不存在")
        if row["owner"] != owner:
            raise HTTPException(403, "只有上传者可以修改可见范围")
        groups = check_permission(body.visibility, body.groups)
        doc_key = row["doc_key"] or row["id"]
        store = app.state.store
        current = store.document_permission(doc_key)["visibility"]
        if (
            body.visibility == "public"
            and current != "public"
            and not reviews.user_is_admin(store, owner)
        ):
            # 普通用户不能直接公开：提交申请，可见范围保持不变，管理员通过后才改成所有人可见。
            reviews.request_publish(store, doc_key, row["id"], owner)
        else:
            store.set_document_permission(doc_key, body.visibility, groups)
            if body.visibility != "public":
                # 改成别的范围就是撤回公开申请；改成仅自己可见时，「公开文档的新版本」不用再审，退回待上架。
                reviews.cancel_publish(store, doc_key, owner)
                if body.visibility == "private":
                    reviews.release_versions(store, doc_key, owner)
        return {
            "document_id": row["id"],
            **store.document_permission(doc_key),
            "publish_review": reviews.publish_states(store, [doc_key]).get(doc_key),
        }

    # 某个版本最近一次版本类审核（提交说明、审核结果）。
    def version_review(document_id):
        with app.state.store.engine.connect() as connection:
            row = (
                connection.execute(
                    select(document_reviews)
                    .where(
                        document_reviews.c.document_id == document_id,
                        document_reviews.c.kind.in_(reviews.VERSION_KINDS),
                    )
                    .order_by(document_reviews.c.created.desc())
                )
                .mappings()
                .first()
            )
        return reviews.review_view(row)

    # 上架、下架、提交审核、查看有问题的分片：只有上传者能操作自己的文档。
    def own_version(document_id, owner):
        row = app.state.store.readable_document(owner, str(document_id))
        if not row:
            raise HTTPException(404, "文档不存在")
        if row["owner"] != owner:
            raise HTTPException(403, "只有上传者可以操作")
        return row

    # 上架：document_id 是要上架的版本。待上架的切换为当前版本（公开文档的新版本先交给管理员审核）；
    # 有问题的不能上架；已经是当前版本、文档下架了，就重新上架。
    @app.post("/documents/{document_id}/list")
    def list_document(
        document_id: UUID, body: ListInput | None = None, owner=Depends(identity)
    ):
        row = own_version(document_id, owner)
        note = body.note if body else None
        result = review_call(
            lambda: reviews.list_version(app.state.store, row["id"], owner, note)
        )
        return {
            "document_id": row["id"],
            "state": result["state"],
            "review": result["review"],
        }

    # 下架：当前版本保留，谁都检索不到，包括上传者自己。
    @app.post("/documents/{document_id}/unlist")
    def unlist_document(document_id: UUID, owner=Depends(identity)):
        row = own_version(document_id, owner)
        review_call(
            lambda: reviews.unlist(app.state.store, row["doc_key"] or row["id"])
        )
        return {"document_id": row["id"], "listing": "unlisted"}

    # 扫描有问题的版本：上传者写明情况后提交管理员审核，通过后上架。
    @app.post("/documents/{document_id}/submit-review")
    def submit_document_review(
        document_id: UUID, body: SubmitReviewInput, owner=Depends(identity)
    ):
        row = own_version(document_id, owner)
        return review_call(
            lambda: reviews.submit_flagged(app.state.store, row["id"], owner, body.note)
        )

    # 安全扫描有问题的分片：原文和命中位置，页面上标出来。
    @app.get("/documents/{document_id}/problems")
    def document_problems(document_id: UUID, owner=Depends(identity)):
        row = own_version(document_id, owner)
        return reviews.problem_chunks(app.state.store, row["id"])

    # 重新处理一个失败的文档版本：改回排队状态并重新投递任务。
    # 以前失败后只能重新上传同一个文件，或者手动改数据库再重启 worker；现在上传者可以在详情页直接重试。
    @app.post("/documents/{document_id}/retry")
    def retry_document(document_id: UUID, owner=Depends(identity)):
        store = app.state.store
        row = store.readable_document(owner, str(document_id))
        if not row:
            raise HTTPException(404, "文档不存在")
        if row["owner"] != owner:
            raise HTTPException(403, "只有上传者可以重新处理文档")
        # 直接提交文本的导入没有原文件，worker 无法重做。
        if not row["path"] or not Path(row["path"]).exists():
            raise HTTPException(409, "原文件不存在，请重新上传")
        # 只在状态仍是 failed 时才改回排队：连续点两次时第二次不会重复投递任务。
        with store.engine.begin() as connection:
            changed = connection.execute(
                documents.update()
                .where(documents.c.id == row["id"], documents.c.status == "failed")
                .values(
                    status="queued",
                    error=None,
                    updated=datetime.now(timezone.utc).isoformat(),
                )
            ).rowcount
        if not changed:
            raise HTTPException(409, "只有处理失败的文档可以重新处理")
        # 清掉解析（第 2 步）及之后的旧步骤，页面上只保留"接收上传文件"并标明是重新排队。
        store.mysql.clear_document_steps(row["id"], 2)
        store.mysql.update_document_step(
            row["id"],
            "queued",
            1,
            "queue",
            "接收上传文件",
            "completed",
            "已重新进入解析队列",
            {"filename": row["filename"], "title": row["title"]},
        )
        store.cache.rpush(
            "ingest:jobs",
            json.dumps(
                {
                    "document_id": row["id"],
                    "owner": row["owner"],
                    "title": row["title"],
                    "path": row["path"],
                    "doc_key": row["doc_key"] or row["id"],
                }
            ),
        )
        return {"document_id": row["id"], "status": "queued"}

    # 为已完成版本里上下文说明生成失败的分片补生成说明。只处理失败的那几个分片，不重新导入整份文档；
    # 任务交给 worker 执行（要调用大模型和向量服务，可能要几十秒），期间版本照常提供检索。
    @app.post("/documents/{document_id}/contexts/retry")
    def retry_document_contexts(document_id: UUID, owner=Depends(identity)):
        store = app.state.store
        row = store.readable_document(owner, str(document_id))
        if not row:
            raise HTTPException(404, "文档不存在")
        if row["owner"] != owner:
            raise HTTPException(403, "只有上传者可以补全上下文")
        if not row["status"].startswith("ready"):
            raise HTTPException(409, "文档处理完成后才能补全上下文")
        if not app.state.models.contextual:
            raise HTTPException(409, "当前没有启用 Contextual Retrieval")
        if not store.missing_context_count(row["id"]):
            raise HTTPException(409, "没有需要补全的分片")
        # 补全时要用原文件还原全文，直接提交文本的导入没有原文件。
        if not row["path"] or not Path(row["path"]).exists():
            raise HTTPException(409, "原文件不存在，无法补全")
        # 只在该步骤不是进行中时才改为进行中：重复点击不会投递第二个任务。
        with store.engine.begin() as connection:
            changed = connection.execute(
                document_steps.update()
                .where(
                    document_steps.c.document_id == row["id"],
                    document_steps.c.step_id == "context",
                    document_steps.c.status != "running",
                )
                .values(
                    status="running",
                    detail="正在补全失败的上下文说明",
                    updated=datetime.now(timezone.utc).isoformat(),
                )
            ).rowcount
        if not changed:
            raise HTTPException(409, "正在补全中，请稍候")
        store.cache.rpush(
            "ingest:jobs",
            json.dumps(
                {"type": "contexts", "document_id": row["id"], "path": row["path"]}
            ),
        )
        return {"document_id": row["id"], "status": "running"}

    # 删除整份文档（全部版本）及其索引和原文件；未完成版本也直接清理已经生成的数据。
    @app.delete("/documents/{document_id}")
    def delete_document(document_id: UUID, owner=Depends(identity)):
        document_key = str(document_id)
        readable = app.state.store.readable_document(owner, document_key)
        if readable is not None and readable["owner"] != owner:
            raise HTTPException(403, "只有上传者可以删除文档")
        with app.state.store.engine.connect() as connection:
            row = (
                connection.execute(
                    select(documents).where(
                        documents.c.id == document_key, documents.c.owner == owner
                    )
                )
                .mappings()
                .first()
            )
            if not row:
                raise HTTPException(404, "文档不存在")
        paths = app.state.store.delete_document(owner, document_key)
        upload_dir = Path(os.getenv("UPLOAD_DIR", "./uploads")).resolve()
        for path in paths:
            if not path:
                continue
            target = Path(path).resolve()
            try:
                target.relative_to(upload_dir)
            except ValueError:
                continue
            target.unlink(missing_ok=True)
        return {
            "document_id": document_key,
            "deleted": True,
            "version_count": len(paths),
        }

    # 业务数据接口统一把校验和权限错误转换成 JSON：detail 是总的原因，errors 按字段给出原因，前端标在对应输入框上。
    @app.exception_handler(DataError)
    async def data_error_handler(request, error):
        return JSONResponse(
            status_code=error.status,
            content={"detail": error.message, "errors": error.errors},
        )

    # 当前用户能看到的数据类型（tab）、字段配置和操作权限。没有查看权限的类型不返回，页面上也就没有这个 tab。
    @app.get("/data/types")
    def data_types(user=Depends(current_user)):
        permissions = user_permissions(app.state.store.engine, user)
        result = []
        for data_type in DATA_TYPES:
            if "read" not in permissions[data_type]:
                continue
            item = public_schema(data_type)
            granted = []
            for action in ACTIONS:
                if action in permissions[data_type]:
                    granted.append(action)
            item["permissions"] = granted
            result.append(item)
        return {"types": result}

    @app.get("/data/{data_type}/records")
    def data_records(
        data_type: str,
        q: str = Query("", max_length=100),
        source: str | None = Query(None),
        batch_id: str | None = Query(None, max_length=36),
        sort: str | None = Query(None, max_length=32),
        direction: Literal["asc", "desc"] = "desc",
        page: int = Query(1, ge=1),
        page_size: int = Query(20, ge=1, le=100),
        user=Depends(current_user),
    ):
        permissions = user_permissions(app.state.store.engine, user)
        require(permissions, data_type, "read")
        return list_records(
            app.state.store.engine,
            data_type,
            permissions,
            q=q,
            source=source,
            batch_id=batch_id,
            sort=sort,
            direction=direction,
            page=page,
            page_size=page_size,
        )

    # 引用字段的下拉选项，例如新增订单时选择客户和商品。
    @app.get("/data/{data_type}/options")
    def data_options(
        data_type: str, q: str = Query("", max_length=100), user=Depends(current_user)
    ):
        permissions = user_permissions(app.state.store.engine, user)
        if data_type not in DATA_TYPES:
            raise HTTPException(404, "数据类型不存在")
        if not can_pick(permissions, data_type):
            raise HTTPException(403, f"没有查看{DATA_TYPES[data_type]['label']}的权限")
        return {"options": ref_options(app.state.store.engine, data_type, q)}

    @app.post("/data/{data_type}/records", status_code=201)
    def create_data_record(
        data_type: str, body: DataRecordInput, user=Depends(current_user)
    ):
        permissions = user_permissions(app.state.store.engine, user)
        require(permissions, data_type, "create")
        record_id = create_record(
            app.state.store.engine, data_type, body.values, user["username"]
        )
        return {"id": record_id}

    @app.patch("/data/{data_type}/records/{record_id}")
    def update_data_record(
        data_type: str,
        record_id: str,
        body: DataRecordInput,
        user=Depends(current_user),
    ):
        permissions = user_permissions(app.state.store.engine, user)
        require(permissions, data_type, "update")
        update_record(
            app.state.store.engine, data_type, record_id, body.values, user["username"]
        )
        return {"id": record_id}

    @app.delete("/data/{data_type}/records/{record_id}")
    def delete_data_record(data_type: str, record_id: str, user=Depends(current_user)):
        permissions = user_permissions(app.state.store.engine, user)
        require(permissions, data_type, "delete")
        delete_record(app.state.store.engine, data_type, record_id, user["username"])
        return {"id": record_id, "deleted": True}

    # AI 生成预览：只返回数据和校验结果，不写库；用户在页面上确认后调用下面的 batches 接口写入。
    # 每次生成都可能调用付费模型，按用户限制每分钟 10 次，防止被刷导致费用失控。
    @app.post("/data/{data_type}/generate")
    def generate_data(
        data_type: str, body: DataGenerateInput, user=Depends(current_user)
    ):
        store = app.state.store
        permissions = user_permissions(store.engine, user)
        require(permissions, data_type, "create")
        count = store.cache.eval(
            "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
            1,
            f"rate:datagen:{user['username']}",
        )
        if count > 10:
            raise HTTPException(429, "每分钟最多生成 10 次")
        return generate_preview(
            store.engine,
            app.state.models,
            data_type,
            body.count,
            body.prompt,
            user["username"],
        )

    # 写入确认后的 AI 生成数据，同一次写入共用一个 batch_id，之后可以整批删除。
    @app.post("/data/{data_type}/batches", status_code=201)
    def create_data_batch(
        data_type: str, body: DataBatchInput, user=Depends(current_user)
    ):
        permissions = user_permissions(app.state.store.engine, user)
        require(permissions, data_type, "create")
        return create_batch(
            app.state.store.engine, data_type, body.rows, user["username"]
        )

    @app.delete("/data/{data_type}/batches/{batch_id}")
    def delete_data_batch(data_type: str, batch_id: str, user=Depends(current_user)):
        permissions = user_permissions(app.state.store.engine, user)
        require(permissions, data_type, "delete")
        return {
            "batch_id": batch_id,
            "deleted": delete_batch(
                app.state.store.engine, data_type, batch_id, user["username"]
            ),
        }

    # 数据权限矩阵（仅管理员）：每个部门对每种数据的查看、新增、修改、删除权限。
    @app.get("/admin/data-permissions")
    def get_data_permissions(admin=Depends(require_admin)):
        types = []
        for data_type, config in DATA_TYPES.items():
            types.append({"key": data_type, "label": config["label"]})
        return {
            "types": types,
            "permissions": permission_matrix(app.state.store.engine),
        }

    @app.put("/admin/data-permissions")
    def put_data_permission(body: DataPermissionInput, admin=Depends(require_admin)):
        with app.state.store.engine.connect() as connection:
            group = connection.execute(
                select(user_groups.c.id).where(user_groups.c.id == body.group_id)
            ).first()
        if group is None:
            raise HTTPException(404, "部门不存在")
        values = save_permission(
            app.state.store.engine,
            body.group_id,
            body.data_type,
            {
                "read": body.read,
                "create": body.create,
                "update": body.update,
                "delete": body.delete,
            },
        )
        return {"group_id": body.group_id, "data_type": body.data_type, **values}

    # 同一会话串行处理；成功请求持久化后，同一 request_id 重放直接返回原结果。
    # mode="agent" 时走 Agent 模式（/agent/chat）：会话、限流、加锁、重放、写 runs 和长期记忆都和固定流程共用，
    # 另外把每一轮的记录写进 agent_runs / agent_rounds；on_round 在每轮结束时调用，流式接口据此推送。
    def process_chat(
        body,
        request,
        owner,
        on_step=None,
        on_token=None,
        mode="fixed",
        on_round=None,
        on_start=None,
    ):
        store = app.state.store
        session_id, request_id = str(body.session_id), str(body.request_id)
        check_session(store, session_id, owner)
        with store.engine.connect() as connection:
            existing = (
                connection.execute(select(runs).where(runs.c.id == request_id))
                .mappings()
                .first()
            )
        if existing:
            if (existing["owner"], existing["session_id"], existing["question"]) != (
                owner,
                session_id,
                body.question,
            ):
                raise HTTPException(409, "request_id 已用于其他请求")
            return existing["response"]

        # Lua 保证计数和过期一起执行，Redis 不可用时拒绝处理。
        count = store.cache.eval(
            "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
            1,
            f"rate:{owner}",
        )
        if count > 30:
            raise HTTPException(429, "每分钟最多 30 次问答")
        lock = store.cache.lock(
            f"chat:{owner}:{session_id}", timeout=300, blocking_timeout=0
        )

        if not lock.acquire(blocking=False):
            raise HTTPException(409, "该会话正在回答，请稍后重试")

        lock_started = time.monotonic()
        preflight = {}
        try:
            # 获取锁后再次检查，避免并发重试重复生成。
            with store.engine.connect() as connection:
                existing = (
                    connection.execute(select(runs).where(runs.c.id == request_id))
                    .mappings()
                    .first()
                )
            if existing:
                if (
                    existing["owner"],
                    existing["session_id"],
                    existing["question"],
                ) != (owner, session_id, body.question):
                    raise HTTPException(409, "request_id 已用于其他请求")
                return existing["response"]
            # 拿到会话锁、确认不是重放之后才开始记录进度（见 app/api/live.py）。
            phase_started = time.monotonic()
            if on_start is not None:
                on_start()
            preflight["live_start_ms"] = round(
                (time.monotonic() - phase_started) * 1000
            )
            phase_started = time.monotonic()
            # 先补写这个会话之前没写进会话记忆的问答（外箱里 pending 的任务），再读取记忆，两种模式都一样。
            catch_up_memory(owner, session_id, request)
            preflight["memory_catch_up_ms"] = round(
                (time.monotonic() - phase_started) * 1000
            )
            phase_started = time.monotonic()
            previous = app.state.memory.history(store, session_id, owner)
            preflight["history_ms"] = round((time.monotonic() - phase_started) * 1000)
            phase_started = time.monotonic()
            last_order = app.state.memory.last_order(store, owner, session_id, previous)
            preflight["last_order_ms"] = round(
                (time.monotonic() - phase_started) * 1000
            )
            phase_started = time.monotonic()
            preflight["total_ms"] = round((time.monotonic() - lock_started) * 1000)
            logger.info(
                "chat_preflight trace_id=%s request_id=%s timings=%s",
                request.state.trace_id,
                request_id,
                preflight,
            )
            # 记下已完成的阶段，处理失败时据此判断失败发生在哪一步。
            completed_steps = []
            started = time.monotonic()

            def track_step(step):
                completed_steps.append(
                    {
                        "id": step["id"],
                        "title": step.get("title"),
                        "duration_ms": step.get("duration_ms"),
                    }
                )
                if on_step is not None:
                    on_step(step)

            try:
                if mode == "agent":
                    result = app.state.agent_mode.run(
                        store,
                        app.state.models,
                        owner,
                        session_id,
                        body.question,
                        previous,
                        last_order,
                        on_step=track_step,
                        on_round=on_round,
                    )
                else:
                    result = app.state.agent.run(
                        store,
                        app.state.models,
                        owner,
                        session_id,
                        body.question,
                        previous,
                        last_order,
                        on_step=track_step,
                        on_token=on_token,
                    )
            except Exception as error:
                record_run_error(
                    request,
                    owner,
                    session_id,
                    request_id,
                    body.question,
                    error,
                    completed_steps,
                    round((time.monotonic() - started) * 1000),
                )
                if isinstance(error, AgentFailed):
                    # 模型调用失败时 runs 里没有记录，已经跑完的轮次照样存进 agent_runs，执行链上可以查看失败前做了什么。
                    try:
                        with store.engine.begin() as connection:
                            save_agent_run(
                                connection, request_id, session_id, owner, error.outcome
                            )
                    except Exception:
                        logger.exception(
                            "agent_run_record_failed trace_id=%s",
                            request.state.trace_id,
                        )
                    raise HTTPException(503, "模型调用失败，请稍后重试") from error
                if isinstance(error, HTTPException):
                    raise error from None
                raise
            result.update(
                {"request_id": request_id, "trace_id": request.state.trace_id}
            )
            lock_owned = lock.owned()
            # TTL 与归属为相邻采样，不记录锁令牌；诊断失败不影响保存判断。
            try:
                lock_ttl_ms = store.cache.pttl(lock.name)
            except Exception:
                lock_ttl_ms = None
                logger.warning(
                    "chat_lock_diagnostics_failed request_id=%s",
                    request_id,
                    exc_info=True,
                )
            logger.info(
                "chat_lock_before_save trace_id=%s request_id=%s owned=%s ttl_ms=%s held_ms=%s workflow_ms=%s",
                request.state.trace_id,
                request_id,
                lock_owned,
                lock_ttl_ms,
                round((time.monotonic() - lock_started) * 1000),
                round((time.monotonic() - started) * 1000),
            )
            if not lock_owned:
                # 会话锁已失效：结果不保存（runs、外箱、会话记忆都不写）。以前这里不留记录，现在记进 run_errors，方便排查。
                error = HTTPException(409, "会话锁已失效，本次回答未保存，请重试")
                record_run_error(
                    request,
                    owner,
                    session_id,
                    request_id,
                    body.question,
                    error,
                    completed_steps,
                    round((time.monotonic() - started) * 1000),
                )
                raise error
            agent_outcome = result.get("agent")
            remember = (
                mode == "agent"
                and app.state.agent_mode.should_remember(result)
                and app.state.agent.response_agent.memory.middleware is not None
            )
            if agent_outcome is not None:
                result["agent"] = agent_summary(agent_outcome)
            # runs 和外箱任务在同一个事务里：要么都写进去，要么都没有（见 app/memory/outbox.py）。
            with store.engine.begin() as connection:
                connection.execute(
                    runs.insert().values(
                        id=request_id,
                        session_id=session_id,
                        owner=owner,
                        question=body.question,
                        response=result,
                        created=datetime.now(timezone.utc).isoformat(),
                        **run_columns(summarize_run(result)),
                    )
                )
                if agent_outcome is not None:
                    save_agent_run(
                        connection, request_id, session_id, owner, agent_outcome
                    )
                if remember:
                    memory_outbox.enqueue(
                        connection,
                        request_id,
                        owner,
                        session_id,
                        body.question,
                        result["answer"],
                    )
            if remember:
                write_memory(
                    result, owner, session_id, request_id, started, on_step, request
                )
            # 长期记忆在后台提取，不增加这次回答的等待时间；提取失败只记日志。
            try:
                app.state.agent.response_agent.memory.long_term.schedule(
                    owner, session_id, request_id, body.question, result
                )
            except Exception:
                logger.warning(
                    "long_memory_schedule_failed trace_id=%s",
                    request.state.trace_id,
                    exc_info=True,
                )
            return result
        finally:
            # 解锁失败不覆盖已经提交的成功结果，锁会自动过期。
            try:
                if lock.owned():
                    lock.release()
            except Exception:
                logger.warning(
                    "lock_release_failed trace_id=%s", request.state.trace_id
                )

    # 补写外箱里这个会话还没写进会话记忆的问答。调用时已经拿到会话锁；补写失败不影响这次提问，任务留着下次再写。
    def catch_up_memory(owner, session_id, request):
        response_agent = app.state.agent.response_agent
        if response_agent.memory.middleware is None:
            return
        try:
            results = memory_outbox.apply_pending(
                app.state.store.engine, response_agent, owner, session_id
            )
        except Exception:
            logger.exception(
                "memory_outbox_catch_up_failed trace_id=%s", request.state.trace_id
            )
            return
        if results:
            logger.warning(
                "memory_outbox_caught_up trace_id=%s session=%s results=%s",
                request.state.trace_id,
                session_id,
                {
                    key: "error" if value.get("error") else "ok"
                    for key, value in results.items()
                },
            )

    # runs 提交之后写会话记忆：按顺序写完这个会话的外箱任务，把这一次的结果做成「写入会话记忆」一步，
    # 插在「完成本次处理」前面，并更新 runs 里保存的步骤。写失败时任务留在外箱，下次提问前补写。
    def write_memory(result, owner, session_id, request_id, started, on_step, request):
        write_started = time.monotonic()
        try:
            results = memory_outbox.apply_pending(
                app.state.store.engine,
                app.state.agent.response_agent,
                owner,
                session_id,
            )
        except Exception as error:
            logger.exception(
                "memory_outbox_apply_failed trace_id=%s", request.state.trace_id
            )
            results = {
                request_id: {"error": f"{type(error).__name__}: {str(error)[:200]}"}
            }
        step = app.state.agent_mode.memory_step(
            results.get(request_id), started, write_started
        )
        if step is None:
            return
        steps = result["steps"]
        position = next(
            (index for index, item in enumerate(steps) if item["id"] == "complete"),
            len(steps),
        )
        steps.insert(position, step)
        try:
            with app.state.store.engine.begin() as connection:
                connection.execute(
                    runs.update().where(runs.c.id == request_id).values(response=result)
                )
        except Exception:
            logger.exception(
                "memory_step_record_failed trace_id=%s", request.state.trace_id
            )
        if on_step is not None:
            on_step(step)

    # 记录一次失败的问答。错误详情只写入数据库供排查，不返回给客户端；记录本身失败不影响原来的错误响应。
    def record_run_error(
        request, owner, session_id, request_id, question, error, steps, duration_ms
    ):
        status_code = error.status_code if isinstance(error, HTTPException) else 503
        detail = (
            error.detail
            if isinstance(error, HTTPException)
            else f"{type(error).__name__}: {error}"
        )
        try:
            with app.state.store.engine.begin() as connection:
                connection.execute(
                    run_errors.insert().values(
                        id=str(uuid4()),
                        request_id=request_id,
                        session_id=session_id,
                        owner=owner,
                        question=question,
                        status_code=status_code,
                        error=str(detail)[:500],
                        last_step=steps[-1]["id"] if steps else None,
                        steps=steps,
                        duration_ms=duration_ms,
                        created=datetime.now(timezone.utc).isoformat(),
                    )
                )
        except Exception:
            logger.exception(
                "run_error_record_failed trace_id=%s", request.state.trace_id
            )

    @app.post("/chat")
    def chat(body: ChatInput, request: Request, owner=Depends(identity)):
        return process_chat(body, request, owner)

    # 通过 SSE 推送后端真实阶段和回答的逐段文字，前端可以在模型调用期间展示实际进度和已生成的内容。
    @app.post("/chat/stream")
    def chat_stream(body: ChatInput, request: Request, owner=Depends(identity)):
        return stream_chat(body, request, owner, "fixed")

    # Agent 模式：和 /chat 用同一个会话和请求格式，处理流程换成 Agent 循环。
    @app.post("/agent/chat")
    def agent_chat(body: ChatInput, request: Request, owner=Depends(identity)):
        return process_chat(body, request, owner, mode="agent")

    # Agent 模式的流式接口：除了 step（处理阶段），每一轮结束时推送 round（这一轮的完整记录），前端逐轮显示执行链。
    # Agent 每轮等模型完整返回后才处理工具调用，不推送 token。
    @app.post("/agent/chat/stream")
    def agent_chat_stream(body: ChatInput, request: Request, owner=Depends(identity)):
        return stream_chat(body, request, owner, "agent")

    # 这个会话有没有正在回答（或刚回答完）的问题。前端打开问答页时调用，有就接着看进度。
    @app.get("/chat/live")
    def chat_live(session_id: str, owner=Depends(identity)):
        check_session(app.state.store, session_id, owner)
        return {"live": live_state.current(app.state.store.cache, owner, session_id)}

    # 重放一次回答的全部进度事件（从第 after 个开始），再接着推送新的，直到 complete / error。只能看自己的。
    @app.get("/chat/live/{request_id}/events")
    def chat_live_events(request_id: str, after: int = 0, owner=Depends(identity)):
        if live_state.owner_of(app.state.store.cache, request_id) != owner:
            raise HTTPException(404, "没有这次回答的进度记录")
        return StreamingResponse(
            live_state.replay(app.state.store.cache, request_id, max(0, after)),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    # 读取一次 Agent 问答的每一轮（会话历史里只存了摘要），只能读自己的。
    @app.get("/agent/runs/{run_id}")
    def agent_run(run_id: UUID, owner=Depends(identity)):
        detail = load_agent_run(app.state.store.engine, str(run_id), owner)
        if detail is None:
            raise HTTPException(404, "执行记录不存在")
        return detail

    def stream_chat(body, request, owner, mode):
        events = Queue()
        # 每个事件同时记进 Redis：切页面、刷新、断网之后，前端可以从 /chat/live 接着看进度（见 app/api/live.py）。
        live = LiveLog(
            app.state.store.cache,
            owner,
            str(body.session_id),
            str(body.request_id),
            body.question,
            mode,
        )

        def put(event, payload):
            events.put((event, payload))
            try:
                live.push(event, payload)
            except Exception:
                logger.warning("chat_live_push_failed", exc_info=True)

        def run():
            try:
                # 原来只推送阶段，回答要等 complete 才整段出现；现在额外推送 token 事件，前端可以逐字显示。
                result = process_chat(
                    body,
                    request,
                    owner,
                    on_step=lambda step: put("step", step),
                    on_token=lambda text: put("token", {"text": text}),
                    mode=mode,
                    on_round=lambda record: put("round", record),
                    on_start=live.start,
                )
                put("complete", result)
            except Exception as error:
                if not isinstance(error, HTTPException):
                    logger.exception("chat_stream_failed")
                detail = (
                    error.detail
                    if isinstance(error, HTTPException)
                    else dependency_error_message(error)
                )
                put(
                    "error",
                    {
                        "detail": detail,
                        "status_code": getattr(error, "status_code", 500),
                    },
                )
            finally:
                try:
                    live.finish()
                except Exception:
                    logger.warning("chat_live_finish_failed", exc_info=True)

        Thread(target=run, daemon=True).start()

        def stream():
            yield "event: started\ndata: {}\n\n"
            while True:
                # 某个阶段（重排模型冷启动、大模型生成、充分性判断）可能几十秒没有任何输出，
                # nginx 默认 60 秒读不到数据就断开，浏览器只报 network error。每 15 秒发一行 SSE 注释保持连接，前端会忽略它。
                try:
                    event, payload = events.get(timeout=15)
                except Empty:
                    yield ": ping\n\n"
                    continue
                body_text = json.dumps(payload, ensure_ascii=False)
                yield f"event: {event}\ndata: {body_text}\n\n"
                if event in {"complete", "error"}:
                    break

        return StreamingResponse(
            stream(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
            },
        )

    # 评测相关接口只允许管理员调用：评测会导入语料、调用模型、修改项目评测集，普通用户不应看到或操作。
    # 评测集浏览：全部题目、题型和语料文档名。评测数据属于项目本身而不是某个用户。
    @app.get("/eval/dataset", dependencies=[Depends(require_admin)])
    def eval_dataset(owner=Depends(identity)):
        corpus = [
            entry["title"] for entry in eval_corpus.list_entries(app.state.store.engine)
        ]
        items = load_dataset()
        from ..evaluation.evidence import target_catalog
        from ..evaluation.grouped_evidence import legacy_groups

        if any(
            item.get("answerable")
            and item.get("evidence")
            and not item.get("evidence_groups")
            for item in items
        ):
            catalog = target_catalog(app.state.store.engine)
            items = [
                {**item, "evidence_groups": legacy_groups(item["evidence"], catalog)}
                if item.get("answerable")
                and item.get("evidence")
                and not item.get("evidence_groups")
                else item
                for item in items
            ]
        reviewed_count = len(select_split(items, "all"))
        return {
            "items": items,
            "types": QUESTION_TYPES,
            "corpus": corpus,
            "reviewed_count": reviewed_count,
            "pending_count": len(items) - reviewed_count,
        }

    # 证据原文所在的分片（评测语料当前的分片里现查，不存分片 id），本地向量模型时附带截断位置。
    @app.post("/eval/evidence", dependencies=[Depends(require_admin)])
    def eval_evidence(body: EvalEvidenceInput):
        texts = [text.strip()[:1000] for text in body.texts if text.strip()]
        return locate_evidence(app.state.store, app.state.models, texts)

    @app.get("/eval/target-chunks", dependencies=[Depends(require_admin)])
    def eval_target_chunks():
        from ..evaluation.evidence import target_catalog

        return {"items": target_catalog(app.state.store.engine)}

    @app.get("/eval/chunks/{chunk_id}", dependencies=[Depends(require_admin)])
    def eval_chunk(chunk_id: str):
        result = load_chunk(app.state.store, chunk_id)
        if result is None:
            raise HTTPException(404, "该分片已不存在，无法读取原文")
        return result

    def dataset_scoring_fields(data):
        if data.get("evidence_groups") is None:
            return data
        if not data.get("answerable"):
            raise HTTPException(422, "无法回答题不应选择目标分片")
        from ..evaluation.evidence import target_catalog
        from ..evaluation.grouped_evidence import validate_groups

        try:
            groups = validate_groups(
                data["evidence_groups"], target_catalog(app.state.store.engine)
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        return {
            **data,
            "evidence_groups": groups,
            "evidence": [group["label"] for group in groups],
        }

    # 手动新增评测题：先验证题型、证据和语料一致性，再追加到项目评测集。
    @app.post(
        "/eval/dataset/items", status_code=201, dependencies=[Depends(require_admin)]
    )
    def add_eval_dataset_item(body: EvalDatasetItemInput, owner=Depends(identity)):
        if body.type not in QUESTION_TYPES:
            raise HTTPException(422, f"未知题型：{body.type}")
        if body.type == "多轮追问" and not (body.history or body.prelude):
            raise HTTPException(422, "多轮追问题必须填写追问历史")
        with app.state.eval_dataset_lock:
            existing = load_dataset()
            evidence = [text.strip() for text in body.evidence if text.strip()]
            item = dataset_scoring_fields(body.model_dump())
            item["id"] = next_item_id(existing, body.answerable)
            if not item.get("evidence_groups"):
                item["evidence"] = evidence
            item["origin"] = "manual"
            item["reviewed"] = True
            problems = validate_dataset(
                existing + [item], corpus_text(app.state.store.engine)
            )
            if problems:
                raise HTTPException(422, problems)
            append_items([item])
        return item

    @app.put(
        "/eval/dataset/items/{item_id}/prelude", dependencies=[Depends(require_admin)]
    )
    def edit_eval_dataset_prelude(item_id: str, body: EvalDatasetPreludeInput):
        with app.state.eval_dataset_lock:
            try:
                item = update_prelude(
                    item_id,
                    [turn.model_dump() for turn in body.prelude],
                    app.state.store.engine,
                )
            except ValueError as error:
                raise HTTPException(422, str(error)) from error
        if item is None:
            raise HTTPException(404, "题目不存在")
        return item

    # 同义改写题在编辑器里一次填写两个问法，但落盘为两条独立题目，检索评测仍逐题执行。
    @app.post(
        "/eval/dataset/pairs", status_code=201, dependencies=[Depends(require_admin)]
    )
    def add_eval_dataset_pair(body: EvalDatasetPairInput, owner=Depends(identity)):
        with app.state.eval_dataset_lock:
            existing = load_dataset()
            evidence = [text.strip() for text in body.evidence if text.strip()]
            pair_id = next_pair_id(existing)
            base = dataset_scoring_fields(body.model_dump())
            evidence = base["evidence"]
            base.pop("original_question")
            base.pop("paraphrase_question")
            items = []
            for question, role in (
                (body.original_question, "original"),
                (body.paraphrase_question, "paraphrase"),
            ):
                item = dict(base)
                item.update(
                    {
                        "id": next_item_id(existing + items, body.answerable),
                        "question": question,
                        "type": "同义改写",
                        "evidence": evidence,
                        "pair_id": pair_id,
                        "pair_role": role,
                        "origin": "manual",
                        "reviewed": True,
                    }
                )
                items.append(item)
            problems = validate_dataset(
                existing + items, corpus_text(app.state.store.engine)
            )
            if problems:
                raise HTTPException(422, problems)
            append_items(items)
        return {"pair_id": pair_id, "items": items}

    # 审核通过一道题后持久化 reviewed 状态，只有审核后的题目才会被实际评测读取。
    @app.post(
        "/eval/dataset/items/{item_id}/review", dependencies=[Depends(require_admin)]
    )
    def review_eval_dataset_item(item_id: str, owner=Depends(identity)):
        with app.state.eval_dataset_lock:
            item = mark_reviewed(item_id)
        if item is None:
            raise HTTPException(404, "评测题目不存在")
        return item

    # AI 起草评测题：只允许真实大模型，生成后立即做同样的证据校验并标记为待人工审核。
    @app.post(
        "/eval/dataset/generate", status_code=201, dependencies=[Depends(require_admin)]
    )
    def generate_eval_dataset_items(
        body: EvalDatasetGenerateInput, owner=Depends(identity)
    ):
        if app.state.models.mode != "openai":
            raise HTTPException(
                422,
                "AI 生成题目需要真实大模型：请设置 MODEL_MODE=openai 和 LLM_API_KEY",
            )
        if body.type and body.type not in QUESTION_TYPES:
            raise HTTPException(422, f"未知题型：{body.type}")
        with app.state.eval_dataset_lock:
            existing = load_dataset()
            try:
                items = generate_items(
                    app.state.models, existing, body.count, body.split, body.type
                )
                from ..evaluation.evidence import target_catalog
                from ..evaluation.grouped_evidence import legacy_groups, validate_groups

                catalog = target_catalog(app.state.store.engine)
                items = [
                    {
                        **item,
                        "evidence_groups": validate_groups(
                            legacy_groups(item["evidence"], catalog), catalog
                        ),
                    }
                    if item.get("answerable")
                    else item
                    for item in items
                ]
            except ValueError as error:
                raise HTTPException(422, str(error))
            except Exception:
                logger.exception("eval_dataset_generation_failed")
                raise HTTPException(502, "AI 生成题目失败，请稍后重试")
            append_items(items)
        return {"items": items}

    # 历次评测列表（不含逐题明细）以及可选的实验组。
    # 文件里仍是 running、但不是本进程正在跑的评测，说明进程中途退出，标记为已中断，避免界面一直显示运行中。
    @app.get("/eval/runs", dependencies=[Depends(require_admin)])
    def eval_runs(owner=Depends(identity)):
        runs = list_runs()
        for run in runs:
            run["status"] = current_status(run)
        suites = []
        for key, label in SUITES.items():
            variants = []
            for name, variant in VARIANTS.items():
                if variant["suite"] == key:
                    variants.append(variant["label"])
            suites.append({"key": key, "label": label, "variants": variants})
        return {"runs": runs, "running": app.state.eval_running, "suites": suites}

    # 单次评测的完整结果，附带上一次同类评测的编号，前端据此默认展示对比。
    @app.get("/eval/runs/{run_id}", dependencies=[Depends(require_admin)])
    def eval_run(run_id: str, owner=Depends(identity)):
        try:
            run = load_run(run_id)
        except ValueError:
            raise HTTPException(404, "评测不存在")
        if run is None:
            raise HTTPException(404, "评测不存在")
        run["status"] = current_status(run)
        from ..evaluation.presentation import normalize_report

        runs = list_runs()
        if run.get("kind") == "special":
            special_suites.attach_previous(run, runs)
            run["previous_id"] = None
            return normalize_report(run)
        base = previous_run(run, runs)
        run["previous_id"] = base["id"] if base else None
        return normalize_report(run)

    @app.put("/eval/runs/{run_id}/note")
    def update_eval_run_note(
        run_id: str, body: EvalRunNoteInput, admin=Depends(require_admin)
    ):
        try:
            value = save_run_note(run_id, body.note, admin["username"])
        except ValueError:
            raise HTTPException(404, "评测不存在") from None
        if value is None:
            raise HTTPException(404, "评测不存在")
        return value

    # 删除单条已落盘评测记录；运行中的记录仍在持续写入，必须等它结束后才能删除。
    @app.delete("/eval/runs/{run_id}", dependencies=[Depends(require_admin)])
    def remove_eval_run(run_id: str, owner=Depends(identity)):
        if app.state.eval_running == run_id:
            raise HTTPException(409, "评测正在运行，不能删除")
        # 批次里还在排队的组：后台轮到它时会继续写这条记录，删了会被重新写回来。
        try:
            queued = load_run(run_id)
        except ValueError:
            raise HTTPException(404, "评测不存在")
        if queued and current_status(queued) == "queued":
            raise HTTPException(409, "评测正在排队，不能删除")
        try:
            deleted = delete_run(run_id)
        except ValueError:
            raise HTTPException(404, "评测不存在")
        if not deleted:
            raise HTTPException(404, "评测不存在")
        return {"id": run_id, "deleted": True}

    # 比较任意两次评测的整体指标。
    @app.get("/eval/compare", dependencies=[Depends(require_admin)])
    def eval_compare(base: str, target: str, owner=Depends(identity)):
        try:
            base_run = load_run(base)
            target_run = load_run(target)
        except ValueError:
            raise HTTPException(404, "评测不存在")
        if base_run is None or target_run is None:
            raise HTTPException(404, "评测不存在")
        return compare_runs(base_run, target_run)

    # 发起评测页「参数配置」：可以单独指定的参数分组、当前系统值，可选的模型配置和提示词版本。
    @app.get("/eval/params", dependencies=[Depends(require_admin)])
    def eval_params_options(owner=Depends(identity)):
        return eval_params.options(app.state.store, app.state.models)

    # 界面上发起一次评测，在后台线程执行并立即返回编号，前端轮询进度。
    def enqueue_evaluation(work, runs):
        ids = {run["id"] for run in runs}
        with app.state.eval_pending_lock:
            app.state.eval_pending.update(ids)

        def queued_work():
            app.state.eval_lock.acquire()
            try:
                work()
            finally:
                with app.state.eval_pending_lock:
                    app.state.eval_pending.difference_update(ids)

        app.state.eval_executor.submit(queued_work)

    @app.post("/eval/runs", status_code=202, dependencies=[Depends(require_admin)])
    def create_eval_run(body: EvalRunInput, owner=Depends(identity)):
        launch = prepare_launch(body)
        freeze_error = None
        try:
            freeze_launch_data([launch])
        except Exception as error:
            freeze_error = str(error)
        run = create_launch_run(launch)
        run["status"] = "queued"
        save_run(run)

        def work():
            try:
                app.state.eval_running = run["id"]
                run["status"] = "running"
                save_run(run)
                if freeze_error:
                    raise ValueError(freeze_error)
                execute_launch(launch, run)
            except Exception as error:
                run.update(status="failed", error=f"冻结评测数据失败：{error}")
                save_run(run)
            finally:
                app.state.eval_running = None
                app.state.eval_lock.release()

        enqueue_evaluation(work, [run])
        return {"id": run["id"], "status": "queued"}

    # 按某条记录的配置重新跑一次（历史列表「选项」里的重跑），生成一条新记录，原记录不动。
    @app.post(
        "/eval/runs/{run_id}/rerun",
        status_code=202,
        dependencies=[Depends(require_admin)],
    )
    def rerun_eval_run(run_id: str, owner=Depends(identity)):
        try:
            source = load_run(run_id)
        except ValueError:
            raise HTTPException(404, "评测不存在")
        if source is None:
            raise HTTPException(404, "评测不存在")
        try:
            body = EvalRunInput(
                **eval_batch.rerun_body(
                    source, eval_corpus.list_entries(app.state.store.engine)
                )
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        return create_eval_run(body, owner)

    # 一次跑多组配置（最多 4 组）：先把每组都校验一遍，有一组不合法就整批不跑；
    # 校验通过后每组先建一条「排队中」的评测记录，后台按顺序一组跑完再跑下一组（重排在本机 CPU 上，并发会互相拖慢）。
    # 某一组失败不影响后面的组。
    @app.post("/eval/batches", status_code=202, dependencies=[Depends(require_admin)])
    def create_eval_batch(body: EvalBatchInput, owner=Depends(identity)):
        if any(config.version == 2 for config in body.configs):
            if not all(config.version == 2 for config in body.configs):
                raise HTTPException(422, "不能混用新旧配置")
            first = body.configs[0]
            for config in body.configs[1:]:
                config.split = first.split
                config.suite_ids = list(first.suite_ids)
                config.corpus_ids = list(first.corpus_ids)

        launches = []
        for index, config in enumerate(body.configs):
            try:
                launches.append(prepare_launch(config))
            except HTTPException as error:
                label = eval_batch.arm_label(config.label, index)
                raise HTTPException(error.status_code, f"{label}：{error.detail}")
        batch_id = eval_batch.new_batch_id()
        runs = []
        for index, launch in enumerate(launches):
            runs.append(
                create_launch_run(
                    launch,
                    {
                        "id": batch_id,
                        "name": body.name.strip(),
                        "index": index,
                        "size": len(launches),
                        "label": eval_batch.arm_label(body.configs[index].label, index),
                    },
                )
            )
        freeze_error = None
        try:
            freeze_launch_data(launches)
        except Exception as error:
            freeze_error = str(error)

        def work():
            try:
                if freeze_error:
                    raise ValueError(freeze_error)
                app.state.eval_batch = batch_id
                for launch, run in zip(launches, runs):
                    app.state.eval_running = run["id"]
                    run["status"] = "running"
                    save_run(run)
                    execute_launch(launch, run)
            except Exception as error:
                for run in runs:
                    if run["status"] == "queued":
                        run.update(status="failed", error=f"冻结评测数据失败：{error}")
                        save_run(run)
            finally:
                app.state.eval_running = None
                app.state.eval_batch = None
                app.state.eval_lock.release()

        enqueue_evaluation(work, runs)
        return {"id": batch_id, "runs": [run["id"] for run in runs]}

    # 按某个批次报告的配置整批重跑一次（历史列表批次行的「重跑」）：照原来每组配置重新发起一份新报告，
    # 原报告不动。新报告沿用原来的批次名和每组的名字，方便两份报告对照。
    @app.post(
        "/eval/batches/{batch_id}/rerun",
        status_code=202,
        dependencies=[Depends(require_admin)],
    )
    def rerun_eval_batch(batch_id: str, owner=Depends(identity)):
        try:
            eval_batch.check_batch_id(batch_id)
        except ValueError:
            raise HTTPException(404, "批次不存在")
        briefs = [
            run for run in list_runs() if (run.get("batch") or {}).get("id") == batch_id
        ]
        if not briefs:
            raise HTTPException(404, "批次不存在")
        briefs.sort(key=lambda run: (run.get("batch") or {}).get("index", 0))
        entries = eval_corpus.list_entries(app.state.store.engine)
        configs = []
        for brief in briefs:
            source = load_run(brief["id"]) or brief
            try:
                body = EvalRunInput(**eval_batch.rerun_body(source, entries))
            except ValueError as error:
                raise HTTPException(422, str(error))
            # 组名沿用原来那份（没起名的还是「配置 A、B…」）。
            body.label = (source.get("batch") or {}).get("label")
            configs.append(body)
        name = (briefs[0].get("batch") or {}).get("name") or ""
        return create_eval_batch(EvalBatchInput(name=name, configs=configs), owner)

    @app.post(
        "/eval/batches/{batch_id}/arms/{run_id}/retry",
        status_code=202,
        dependencies=[Depends(require_admin)],
    )
    def retry_eval_arm(batch_id: str, run_id: str):
        import copy

        try:
            source = load_run(run_id)
        except ValueError:
            raise HTTPException(404, "评测不存在")
        if not source or (source.get("batch") or {}).get("id") != batch_id:
            raise HTTPException(404, "配置不属于这份报告")
        if current_status(source) not in ("failed", "interrupted"):
            raise HTTPException(409, "只能重试失败或中断的配置")
        try:
            body = EvalRunInput(
                **eval_batch.rerun_body(
                    source, eval_corpus.list_entries(app.state.store.engine)
                )
            )
            effective = source.get("effective") or {}
            if source.get("config", {}).get("version") == 2:
                body.params = {
                    **body.params,
                    **{
                        key: {
                            field: value
                            for field, value in effective[key].items()
                            if field in ("provider", "model")
                        }
                        for key in ("llm", "judge")
                        if effective.get(key) and app.state.models.mode == "openai"
                    },
                }
            launch = prepare_launch(body, source.get("question_snapshot"))
            old_corpus = {
                item.get("title"): item.get("sha256")
                for item in source.get("config", {}).get("corpus") or []
            }
            if any(
                old_corpus.get(item["title"])
                and old_corpus[item["title"]] != item.get("sha256")
                for item in launch["corpus"]
            ):
                raise ValueError("语料内容已改变，请创建新的评测报告")
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        if source.get("question_snapshot") is not None:
            launch["questions"] = copy.deepcopy(source["question_snapshot"])
        if source.get("frozen"):
            launch["prepared"].update(copy.deepcopy(source["frozen"]))
        attempt = {key: value for key, value in source.items() if key != "attempts"}
        source["attempts"] = [*(source.get("attempts") or []), attempt]
        source.update(
            status="queued",
            error=None,
            finished=None,
            summary=None,
            questions=[],
            by_type={},
            progress={"done": 0, "total": 0},
        )
        save_run(source)

        def work():
            try:
                app.state.eval_running = run_id
                app.state.eval_batch = batch_id
                source["status"] = "running"
                save_run(source)
                if body.version == 2 and launch["prepared"].get("data_scope") is None:
                    freeze_launch_data([launch])
                execute_launch(launch, source)
            except Exception as error:
                source.update(status="failed", error=f"冻结评测数据失败：{error}")
                save_run(source)
            finally:
                app.state.eval_running = None
                app.state.eval_batch = None
                app.state.eval_lock.release()

        enqueue_evaluation(work, [source])
        return {"id": batch_id, "run_id": run_id}

    # 批次报告：各组的状态、配置差异和完整结果，前端用单次评测同一套报告组件一列一列并排。
    @app.get("/eval/batches/{batch_id}", dependencies=[Depends(require_admin)])
    def eval_batch_report(batch_id: str, owner=Depends(identity)):
        try:
            eval_batch.check_batch_id(batch_id)
        except ValueError:
            raise HTTPException(404, "批次不存在")
        briefs = [
            run for run in list_runs() if (run.get("batch") or {}).get("id") == batch_id
        ]
        if not briefs:
            raise HTTPException(404, "批次不存在")
        briefs.sort(key=lambda run: (run.get("batch") or {}).get("index", 0))
        from ..evaluation.presentation import normalize_report

        runs = []
        for brief in briefs:
            run = load_run(brief["id"]) or brief
            run["status"] = current_status(run)
            runs.append(normalize_report(run) if run["status"] == "completed" else run)
        return eval_batch.report(batch_id, runs)

    @app.post("/eval/prelude/answer", dependencies=[Depends(require_admin)])
    def generate_eval_prelude(body: EvalPreludeAnswerInput):
        from uuid import uuid4
        from ..evaluation.flow import rewrite_item
        from ..evaluation.generation import answer_question
        from ..evaluation.retrieval import import_corpus
        from ..tools.search import DocumentSearchTool

        corpus = pick_corpus(body.corpus_ids)
        item = {
            "id": str(uuid4()),
            "question": body.question,
            "prelude": [turn.model_dump() for turn in body.prelude],
        }
        acquire_eval_lock()
        responder = None
        try:
            responder = ResponseAgent(app.state.models, use_postgres=False)
            with limit_titles(EVAL_OWNER, [entry["title"] for entry in corpus]):
                import_corpus(app.state.store, app.state.models)
                rewrite = rewrite_item(app.state.store, app.state.models, item)
                tool = DocumentSearchTool()
                retrieved = tool.execute(
                    app.state.store,
                    app.state.models,
                    EVAL_OWNER,
                    rewrite["queries"],
                    rewrite["standalone_query"],
                )
                checked = tool.check_sufficiency(
                    app.state.store,
                    app.state.models,
                    EVAL_OWNER,
                    rewrite["queries"],
                    rewrite["standalone_query"],
                    retrieved,
                )
                sources = checked["sources"]
                relations = checked.get("relations") or []
                answer = answer_question(
                    app.state.models,
                    responder,
                    "prelude-" + item["id"],
                    item,
                    rewrite["standalone_query"],
                    sources,
                    {"verdict": checked["verdict"], "missing": checked["missing"]},
                    relations,
                )
                return {"answer": answer, "sources": sources, "relations": relations}
        finally:
            if responder is not None:
                responder.close()
            app.state.eval_lock.release()

    # 发起前的全部检查：题目、模式、模型、语料、参数都不对时直接拒绝，不留下失败的记录。返回开跑需要的全部内容。
    def prepare_launch(body, question_snapshot=None):
        if body.version == 2:
            if body.kind not in ("retrieval", "generation"):
                raise HTTPException(422, "统一配置只支持检索评测和生成评测")
            if body.kind == "generation" and body.mode == "agent":
                raise HTTPException(422, "生成评测不支持 Agent")
            if body.suites or body.compare_memory:
                raise HTTPException(422, "请将不同方案保存为独立配置")
            if len(set(body.methods)) != len(body.methods):
                raise HTTPException(422, "检索方式不能重复")
            body.modes = [body.mode]

        for suite in body.suites:
            if suite not in SUITES:
                raise HTTPException(422, f"未知实验组：{suite}")
        if body.version == 2 and question_snapshot is None:
            try:
                sources = (
                    special_suites.load_for_run(app.state.store.engine, body.suite_ids)
                    if body.suite_ids
                    else []
                )
                question_snapshot = eval_configuration.validate_questions(
                    eval_configuration.questions(load_dataset(), body.split, sources),
                    body.kind,
                )
                if sources:
                    body.split = "all"
            except ValueError as error:
                raise HTTPException(422, str(error)) from error
        special = None
        if body.kind == "special":
            # 专项评测：每个专项按自己的评测方式跑；回答和多轮对话要生成和评审，需要真实大模型。
            try:
                loaded = special_suites.load_for_run(
                    app.state.store.engine, body.suite_ids
                )
            except ValueError as error:
                raise HTTPException(422, str(error))
            needs_llm = [
                suite["name"]
                for suite in loaded
                if suite["method"] in special_suites.LLM_METHODS
            ]
            if needs_llm and app.state.models.mode != "openai":
                raise HTTPException(
                    422,
                    f"「{'」「'.join(needs_llm)}」需要真实大模型：请设置 MODEL_MODE=openai 和 LLM_API_KEY",
                )
            if "agent" in body.modes:
                # 专项里只有检索方式能跑 Agent；回答、多轮对话方式照常只跑固定流程。
                if not any(suite["method"] == "retrieval" for suite in loaded):
                    raise HTTPException(422, "Agent 只能跑检索方式的专项")
                if (
                    app.state.models.mode != "openai"
                    and app.state.agent_mode.client_factory is None
                ):
                    raise HTTPException(
                        422,
                        "Agent 检索评测需要真实大模型：请设置 MODEL_MODE=openai 和 LLM_API_KEY",
                    )
            special = {
                "suites": [
                    {"id": suite["id"], "name": suite["name"]} for suite in loaded
                ],
                "compare_memory": body.compare_memory,
            }
            needs_responder = any(suite["method"] == "answer" for suite in loaded)
        else:
            needs_responder = body.kind == "generation"
            if "agent" in body.modes:
                # Agent 检索评测：每道题让 Agent 真跑一遍，需要真实大模型；目前只评检索（只看最后拿到的资料）。
                if body.kind != "retrieval":
                    raise HTTPException(422, "Agent 目前只支持检索评测")
                if (
                    app.state.models.mode != "openai"
                    and app.state.agent_mode.client_factory is None
                ):
                    raise HTTPException(
                        422,
                        "Agent 检索评测需要真实大模型：请设置 MODEL_MODE=openai 和 LLM_API_KEY",
                    )
            if body.kind == "generation" and app.state.models.mode != "openai":
                raise HTTPException(
                    422,
                    "生成评测需要真实大模型：请设置 MODEL_MODE=openai 和 LLM_API_KEY",
                )
            if body.kind == "generation" and body.suites:
                raise HTTPException(
                    422, "生成评测只运行基线，消融实验和参数对比请切换为检索评测"
                )
            # 启动前检查审核后的题目，避免所有题目都在待审核时创建一个必然失败的空评测。
            if question_snapshot is None and not select_split(
                load_dataset(), body.split
            ):
                raise HTTPException(422, "当前题目范围没有已审核题目，请先审核评测题")
        corpus = pick_corpus(body.corpus_ids)
        if body.version == 2 and "graph" in body.methods:
            selected_ids = {entry["id"] for entry in corpus}
            missing_graph = [
                entry["title"]
                for entry in eval_corpus.list_entries(app.state.store.engine)
                if entry["id"] in selected_ids and not entry.get("graph_ready")
            ]
            if missing_graph:
                raise HTTPException(
                    422,
                    f"以下文档没有生效图谱，请先建图或取消图检索：{'、'.join(missing_graph)}",
                )

        # 只对这次评测生效的参数，启动前先校验：参数范围、模型配置、提示词版本不对时直接拒绝，不留下失败的记录。
        try:
            run_params, prepared = eval_params.prepare(
                app.state.store, app.state.models, body.params
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if body.version == 2:
            prepared = eval_params.freeze(app.state.store, app.state.models, prepared)
            prepared["methods"] = body.methods
        return {
            "body": body,
            "questions": question_snapshot,
            "special": special,
            "needs_responder": needs_responder,
            "corpus": corpus,
            "params": run_params,
            "prepared": prepared,
        }

    def acquire_eval_lock():
        if app.state.corpus_importing:
            raise HTTPException(409, "正在导入评测语料，等导入完再发起评测")
        if not app.state.eval_lock.acquire(blocking=False):
            raise HTTPException(409, "已有评测正在运行，请等待完成")

    # 建评测记录：单独发起的直接是运行中；批次里的先是排队中，轮到它时才改成运行中。
    def freeze_launch_data(launches):
        from ..evaluation.retrieval import import_corpus
        from ..graph.retrieve import scope_versions
        import copy

        first = launches[0]
        if first["body"].version != 2:
            return
        from ..evaluation import document_refs

        chosen = {item["id"] for item in first["corpus"]}
        documents = [
            item
            for item in document_refs.entries(app.state.store.engine)
            if item["id"] in chosen
        ]
        if not documents or any(item["missing"] for item in documents):
            raise ValueError("所选知识库文档已删除或尚未处理完成，请重新选择")
        scope = {
            "documents": documents,
            "versions": {item["document_id"]: item["version"] for item in documents},
        }
        versions = [
            item["version_id"] for item in scope_versions(app.state.store.engine, scope)
        ]
        if any("graph" in launch["body"].methods for launch in launches):
            missing = [item["title"] for item in documents if not item["graph_ready"]]
            if missing:
                raise ValueError(
                    f"以下文档没有生效图谱，请先建图或取消图检索：{'、'.join(missing)}"
                )
        for launch in launches:
            launch["prepared"].update(
                data_scope=copy.deepcopy(scope), graph_versions=list(versions)
            )
            launch["questions"] = copy.deepcopy(first["questions"])

    def create_launch_run(launch, batch=None):
        body = launch["body"]
        run = start_run(
            body.kind,
            None if launch["special"] else body.split,
            body.suites,
            launch["special"],
            body.modes if body.kind in ("retrieval", "special") else ("fixed",),
            launch["corpus"],
            launch["params"],
        )
        if body.version == 2:
            run["config"].update(
                version=2,
                methods=body.methods,
                modes=[body.mode],
                suite_ids=body.suite_ids,
                # 题集名字跟着记录存下来：历史记录的「范围」显示它，题集以后改名或删掉也还是当时的名字。
                suite_names=list(
                    dict.fromkeys(
                        item["source_suite_name"]
                        for item in launch["questions"] or []
                        if item.get("source_suite_name")
                    )
                ),
            )
            run["question_snapshot"] = launch["questions"]
            with eval_params.applied(app.state.models, launch["prepared"]) as (
                run_models,
                judge_models,
            ):
                run["effective"] = eval_params.effective(run_models, judge_models)
                if body.version == 2:
                    run["frozen"] = {
                        key: value
                        for key, value in launch["prepared"].items()
                        if key
                        in (
                            "settings",
                            "prompts",
                            "methods",
                            "data_scope",
                            "graph_versions",
                        )
                    }
                    run["question_snapshot"] = launch["questions"]
            save_run(run)
        if batch is not None:
            run["batch"] = batch
            run["status"] = "queued"
            save_run(run)
        return run

    # 在当前（后台）线程里跑一组配置；出错只记在这条记录上，不往外抛，批次里的下一组照常跑。
    def execute_launch(launch, run):
        body = launch["body"]
        corpus = launch["corpus"]
        responder = None
        try:
            # 评测线程里套上这次的参数：覆盖的运行参数、提示词版本只在这个线程生效，模型用复制出来的一份，线上不受影响。
            with eval_params.applied(app.state.models, launch["prepared"]) as (
                run_models,
                judge_models,
            ):
                run["effective"] = eval_params.effective(run_models, judge_models)
                if body.version == 2:
                    run["frozen"] = {
                        key: value
                        for key, value in launch["prepared"].items()
                        if key
                        in (
                            "settings",
                            "prompts",
                            "methods",
                            "data_scope",
                            "graph_versions",
                        )
                    }
                    run["question_snapshot"] = launch["questions"]
                if launch["needs_responder"]:
                    # 生成评测只验证回答质量，不应把评测题写进线上会话的持久化记忆，回答 Agent 用进程内记忆。
                    responder = ResponseAgent(run_models, use_postgres=False)
                # 评测账号这次只检索勾选的语料：导入、固定流程、补充检索、Agent、完整问答都经过同一个检索入口。
                with limit_titles(EVAL_OWNER, [item["title"] for item in corpus]):
                    execute_run(
                        app.state.store,
                        run_models,
                        launch["questions"]
                        if launch.get("questions") is not None
                        else ([] if launch["special"] else load_dataset()),
                        run,
                        generate=body.kind == "generation",
                        responder=responder,
                        agent_mode=app.state.agent_mode,
                    )
        except Exception as error:
            logger.exception("eval_run_failed run_id=%s", run["id"])
            # execute_run 自己会记失败；它之前（套参数、建回答模块）出错时这里补记，免得一直显示运行中。
            if run.get("status") in ("running", "queued"):
                run["status"] = "failed"
                run["error"] = f"{type(error).__name__}: {error}"[:500]
                save_run(run)
        finally:
            if responder is not None:
                responder.close()

    # 记录上写着运行中、排队中，但进程里已经不在跑这一条（进程中途退出过），显示成已中断。
    def current_status(run):
        if run.get("status") == "running" and run["id"] != app.state.eval_running:
            return "interrupted"
        if run.get("status") == "queued" and run["id"] not in app.state.eval_pending:
            return "interrupted"
        return run.get("status")

    # 这次评测用哪几份语料：不传就是语料库里的全部；记进评测配置（编号、标题、内容指纹），对比两次评测时能看出语料变了。
    def pick_corpus(corpus_ids):
        entries = eval_corpus.list_entries(app.state.store.engine)
        if corpus_ids:
            by_id = {entry["id"]: entry for entry in entries}
            unknown = [entry_id for entry_id in corpus_ids if entry_id not in by_id]
            if unknown:
                raise HTTPException(422, "语料不存在或已删除，请刷新后重新勾选")
            entries = [by_id[entry_id] for entry_id in dict.fromkeys(corpus_ids)]
        if not entries:
            raise HTTPException(
                422, "评测语料库是空的：请先在「评测语料库」选择知识库文档"
            )
        missing = [entry["title"] for entry in entries if entry["missing"]]
        if missing:
            raise HTTPException(422, f"这些语料的文件不存在：{'、'.join(missing)}")
        return [
            {"id": entry["id"], "title": entry["title"], "sha256": entry["sha256"]}
            for entry in entries
        ]

    # 评测语料库：评测检索的文档。上传 Markdown / 文本，评测开跑时勾选用哪几份（见 app/evaluation/corpus.py）。
    # 每份带上在评测账号里的导入情况：已导入几个分片、内容改过还没重新导入、还没导入（下次评测开跑时导入）。
    @app.get("/eval/config-templates", dependencies=[Depends(require_admin)])
    def list_eval_config_templates():
        from ..mysql.store import eval_config_templates, eval_suites

        with app.state.store.engine.connect() as connection:
            rows = [
                dict(row)
                for row in connection.execute(
                    select(eval_config_templates).order_by(
                        eval_config_templates.c.updated.desc()
                    )
                ).mappings()
            ]
            suites = dict(
                connection.execute(select(eval_suites.c.id, eval_suites.c.name)).all()
            )
        corpus = {
            entry["id"]: entry
            for entry in eval_corpus.list_entries(app.state.store.engine)
        }
        for row in rows:
            config = row["config"]
            row["suite_names"] = [
                suites.get(key, "已删除的题集") for key in config.get("suite_ids", [])
            ]
            row["corpus_names"] = [
                corpus.get(key, {}).get("title", "已移除的语料")
                for key in config.get("corpus_ids", [])
            ]
            issues = []
            if any(key not in suites for key in config.get("suite_ids", [])):
                issues.append("题集已删除")
            if any(
                key not in corpus or corpus[key].get("missing")
                for key in config.get("corpus_ids", [])
            ):
                issues.append("语料已移除或不可用")
            try:
                eval_params.prepare(
                    app.state.store, app.state.models, config.get("params")
                )
            except ValueError as error:
                issues.append(str(error))
            row["issues"] = issues
        return {"items": rows}

    def persist_eval_template(body, admin, template_id=None):
        from ..mysql.store import eval_config_templates

        name = body.name.strip()
        if not name:
            raise HTTPException(422, "请输入配置模板名称")
        if body.config.kind == "special" or (
            body.config.kind == "generation" and body.config.mode == "agent"
        ):
            raise HTTPException(422, "不支持此评测配置组合")
        try:
            cleaned, _ = eval_params.prepare(
                app.state.store, app.state.models, body.config.params
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        now = datetime.now(timezone.utc).isoformat()
        config = body.config.model_dump()
        config["params"] = cleaned
        config["version"] = 2
        if len(set(body.config.methods)) != len(body.config.methods):
            raise HTTPException(422, "检索方式不能重复")
        values = {"name": name, "config": config, "updated": now}
        with app.state.store.engine.begin() as connection:
            if template_id:
                if not connection.execute(
                    select(eval_config_templates.c.id).where(
                        eval_config_templates.c.id == template_id
                    )
                ).first():
                    raise HTTPException(404, "配置模板不存在")
                connection.execute(
                    eval_config_templates.update()
                    .where(eval_config_templates.c.id == template_id)
                    .values(**values)
                )
            else:
                template_id = str(uuid4())
                connection.execute(
                    eval_config_templates.insert().values(
                        id=template_id,
                        created_by=admin["username"],
                        created=now,
                        **values,
                    )
                )
        return {"id": template_id}

    @app.post("/eval/config-templates", status_code=201)
    def create_eval_config_template(
        body: EvalConfigTemplateInput, admin=Depends(require_admin)
    ):
        return persist_eval_template(body, admin)

    @app.put("/eval/config-templates/{template_id}")
    def update_eval_config_template(
        template_id: str, body: EvalConfigTemplateInput, admin=Depends(require_admin)
    ):
        return persist_eval_template(body, admin, template_id)

    @app.delete(
        "/eval/config-templates/{template_id}", dependencies=[Depends(require_admin)]
    )
    def remove_eval_config_template(template_id: str):
        from ..mysql.store import eval_config_templates

        with app.state.store.engine.begin() as connection:
            count = connection.execute(
                eval_config_templates.delete().where(
                    eval_config_templates.c.id == template_id
                )
            ).rowcount
            if not count:
                raise HTTPException(404, "配置模板不存在")
        return {"deleted": True}

    @app.get("/eval/corpus", dependencies=[Depends(require_admin)])
    def eval_corpus_list():
        from ..evaluation import document_refs

        return {
            "items": document_refs.entries(app.state.store.engine),
            "suffixes": [],
            "max_bytes": 0,
        }

    @app.get("/eval/document-candidates", dependencies=[Depends(require_admin)])
    def eval_document_candidates():
        from ..evaluation import document_refs

        return {"items": document_refs.candidates(app.state.store.engine)}

    @app.put("/eval/document-references", dependencies=[Depends(require_admin)])
    def eval_document_references(body: dict):
        if app.state.eval_running or app.state.eval_batch:
            raise HTTPException(409, "有评测正在运行，完成后再调整语料列表")
        from ..evaluation import document_refs

        ids = body.get("document_ids")
        if not isinstance(ids, list) or not all(isinstance(key, str) for key in ids):
            raise HTTPException(422, "请选择文档")
        available = {
            item["id"] for item in document_refs.candidates(app.state.store.engine)
        }
        if any(key not in available for key in ids):
            raise HTTPException(422, "文档不存在，请刷新后重新选择")
        document_refs.save(app.state.store.engine, ids)
        return {"saved": True}

    @app.get("/eval/corpus/{entry_id}", dependencies=[Depends(require_admin)])
    def eval_corpus_get(entry_id: str):
        entry = eval_corpus.get_entry(app.state.store.engine, entry_id)
        if entry is None:
            raise HTTPException(404, "语料不存在")
        try:
            content = eval_corpus.read_content(entry)
        except eval_corpus.CorpusError as error:
            raise HTTPException(404, str(error))
        return {
            "id": entry["id"],
            "title": entry["title"],
            "filename": entry["filename"],
            "content": content,
        }

    # 语料在评测账号里的分片：和知识库文档的「全部分块」同一个格式。还没导入时 404，可以先点「导入」。
    @app.get("/eval/corpus/{entry_id}/chunks", dependencies=[Depends(require_admin)])
    def eval_corpus_chunks(
        entry_id: str,
        page: int = Query(1, ge=1),
        page_size: int = Query(10, ge=1, le=100),
    ):
        engine = app.state.store.engine
        entry = eval_corpus.get_entry(engine, entry_id)
        if entry is None:
            raise HTTPException(404, "语料不存在")
        if entry.get("missing"):
            raise HTTPException(404, "文档不可用")
        result = app.state.store.list_document_chunks(
            entry["owner"], entry["document_id"], page, page_size
        )
        if result is None:
            raise HTTPException(404, "文档分片不存在")
        result["stale"] = False
        return result

    # 现在就把这份语料导入评测账号（切分、算向量、生成上下文说明），不用等下次评测。后台跑，和评测共用 eval_lock。
    @app.post(
        "/eval/corpus/{entry_id}/import",
        status_code=202,
        dependencies=[Depends(require_admin)],
    )
    def eval_corpus_import(entry_id: str):
        raise HTTPException(410, "评测语料已改为引用知识库文档，请在评测语料页选择文档")

    @app.post("/eval/corpus", status_code=201)
    def eval_corpus_upload(
        files: list[UploadFile] = File(...), admin=Depends(require_admin)
    ):
        raise HTTPException(410, "评测语料已改为引用知识库文档，请在评测语料页选择文档")

    @app.put("/eval/corpus/{entry_id}", dependencies=[Depends(require_admin)])
    def eval_corpus_replace(entry_id: str, files: list[UploadFile] = File(...)):
        raise HTTPException(410, "评测语料已改为引用知识库文档，请在评测语料页选择文档")

    # 删除语料：评测正在跑时不能删（它可能正在检索这份）。评测账号里导入过的这份文档一起删掉。
    @app.delete("/eval/corpus/{entry_id}", dependencies=[Depends(require_admin)])
    def eval_corpus_delete(entry_id: str):
        if app.state.eval_running or app.state.corpus_importing:
            raise HTTPException(409, "有评测正在运行，等它跑完再删除语料")
        from ..evaluation import document_refs

        ids = document_refs.saved(app.state.store.engine)
        if entry_id not in ids:
            raise HTTPException(404, "语料不存在")
        document_refs.save(
            app.state.store.engine, [key for key in ids if key != entry_id]
        )
        return {"id": entry_id, "deleted": True}

    # 专项评测集：管理员自建，每个专项针对一个方向，题目在评测语料上跑，不计入调参分数。
    def suite_or_404(result):
        if result is None:
            raise HTTPException(404, "专项不存在")
        return result

    @app.get("/eval/suites", dependencies=[Depends(require_admin)])
    def eval_suites_list():
        return special_suites.list_suites(app.state.store.engine)

    @app.post("/eval/suites", status_code=201)
    def eval_suite_create(body: EvalSuiteInput, admin=Depends(require_admin)):
        try:
            return special_suites.create_suite(
                app.state.store.engine,
                body.name,
                body.description,
                body.method,
                admin["username"],
                body.search_mode,
            )
        except ValueError as error:
            raise HTTPException(422, str(error))

    @app.get("/eval/suites/{suite_id}", dependencies=[Depends(require_admin)])
    def eval_suite_get(suite_id: str):
        return suite_or_404(special_suites.get_suite(app.state.store.engine, suite_id))

    @app.put("/eval/suites/{suite_id}", dependencies=[Depends(require_admin)])
    def eval_suite_update(suite_id: str, body: EvalSuiteInput):
        try:
            return suite_or_404(
                special_suites.update_suite(
                    app.state.store.engine,
                    suite_id,
                    body.name,
                    body.description,
                    body.method,
                    body.search_mode,
                )
            )
        except ValueError as error:
            raise HTTPException(422, str(error))

    @app.delete("/eval/suites/{suite_id}", dependencies=[Depends(require_admin)])
    def eval_suite_delete(suite_id: str):
        if not special_suites.delete_suite(app.state.store.engine, suite_id):
            raise HTTPException(404, "专项不存在")
        return {"id": suite_id, "deleted": True}

    @app.post("/eval/suites/{suite_id}/items", status_code=201)
    def eval_suite_item_add(
        suite_id: str, body: EvalSuiteItemInput, admin=Depends(require_admin)
    ):
        try:
            return suite_or_404(
                special_suites.add_item(
                    app.state.store.engine,
                    suite_id,
                    body.model_dump(),
                    admin["username"],
                )
            )
        except ValueError as error:
            raise HTTPException(422, str(error))

    @app.put(
        "/eval/suites/{suite_id}/items/{item_id}", dependencies=[Depends(require_admin)]
    )
    def eval_suite_item_update(suite_id: str, item_id: str, body: EvalSuiteItemInput):
        try:
            result = special_suites.update_item(
                app.state.store.engine, suite_id, item_id, body.model_dump()
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if result is None:
            raise HTTPException(404, "题目不存在")
        return result

    @app.patch(
        "/eval/suites/{suite_id}/items/{item_id}/enabled",
        dependencies=[Depends(require_admin)],
    )
    def eval_suite_item_enabled(
        suite_id: str, item_id: str, body: EvalSuiteItemEnabledInput
    ):
        result = special_suites.set_item_enabled(
            app.state.store.engine, suite_id, item_id, body.enabled
        )
        if result is None:
            raise HTTPException(404, "题目不存在")
        return result

    @app.delete(
        "/eval/suites/{suite_id}/items/{item_id}", dependencies=[Depends(require_admin)]
    )
    def eval_suite_item_delete(suite_id: str, item_id: str):
        result = special_suites.delete_item(app.state.store.engine, suite_id, item_id)
        if result is None:
            raise HTTPException(404, "题目不存在")
        return result

    # 巡检复测集（代码里仍叫 regression / eval_sets）：题目是真实用户的提问，按提问人的权限在线上知识库里跑，只允许管理员调用。
    @app.get("/eval/sets", dependencies=[Depends(require_admin)])
    def eval_sets_list():
        return regression.list_sets(app.state.store)

    @app.post("/eval/sets", status_code=201)
    def eval_set_create(body: EvalSetInput, admin=Depends(require_admin)):
        try:
            return regression.create_set(
                app.state.store, body.name, body.description, admin["username"]
            )
        except ValueError as error:
            raise HTTPException(422, str(error))

    @app.get("/eval/sets/{set_id}", dependencies=[Depends(require_admin)])
    def eval_set_get(set_id: str):
        result = regression.get_set(app.state.store, set_id)
        if result is None:
            raise HTTPException(404, "评测集不存在")
        return result

    @app.patch("/eval/sets/{set_id}", dependencies=[Depends(require_admin)])
    def eval_set_update(set_id: str, body: EvalSetInput):
        try:
            result = regression.update_set(
                app.state.store, set_id, body.name, body.description
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if result is None:
            raise HTTPException(404, "评测集不存在")
        return result

    @app.delete(
        "/eval/sets/{set_id}", status_code=204, dependencies=[Depends(require_admin)]
    )
    def eval_set_delete(set_id: str):
        if not regression.delete_set(app.state.store, set_id):
            raise HTTPException(404, "评测集不存在")

    @app.post("/eval/sets/{set_id}/items", status_code=201)
    def eval_set_items_add(
        set_id: str, body: EvalSetItemsInput, admin=Depends(require_admin)
    ):
        try:
            added = regression.add_items(
                app.state.store,
                set_id,
                [item.model_dump() for item in body.items],
                admin["username"],
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if added is None:
            raise HTTPException(404, "评测集不存在")
        return {"items": added}

    @app.put(
        "/eval/sets/{set_id}/items/{item_id}", dependencies=[Depends(require_admin)]
    )
    def eval_set_item_update(set_id: str, item_id: str, body: EvalSetItemInput):
        try:
            item = regression.update_item(
                app.state.store, set_id, item_id, body.model_dump()
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if item is None:
            raise HTTPException(404, "题目不存在")
        return item

    # 编辑题目时选择期望命中的文档。
    @app.get("/eval/documents", dependencies=[Depends(require_admin)])
    def eval_document_options():
        return {"documents": regression.document_options(app.state.store)}

    @app.delete(
        "/eval/sets/{set_id}/items/{item_id}",
        status_code=204,
        dependencies=[Depends(require_admin)],
    )
    def eval_set_item_delete(set_id: str, item_id: str):
        if not regression.delete_item(app.state.store, set_id, item_id):
            raise HTTPException(404, "题目不存在")

    # 运行巡检复测集：后台线程逐题执行，前端轮询评测集详情里的运行状态。
    @app.post("/eval/sets/{set_id}/runs", status_code=202)
    def eval_set_run(set_id: str, body: EvalSetRunInput, admin=Depends(require_admin)):
        try:
            run_id = regression.start_run(
                app.state.store, set_id, body.kind, admin["username"]
            )
        except ValueError as error:
            raise HTTPException(409 if "正在运行" in str(error) else 422, str(error))
        if run_id is None:
            raise HTTPException(404, "评测集不存在")
        thread = Thread(
            target=regression.execute_run,
            args=(app.state.store, app.state.models, run_id),
            daemon=True,
        )
        app.state.regression_threads[run_id] = thread
        thread.start()
        return {"id": run_id, "status": "running"}

    @app.get("/eval/sets/{set_id}/runs/{run_id}", dependencies=[Depends(require_admin)])
    def eval_set_run_get(set_id: str, run_id: str):
        result = regression.get_run(app.state.store, set_id, run_id)
        if result is None:
            raise HTTPException(404, "运行记录不存在")
        return result

    # 界面配色（蓝调 / 绿调）：所有页面启动时读取，登录页也要用，所以不需要登录。只返回这一项。
    @app.get("/settings/ui")
    def ui_settings():
        return {"theme": runtime_config.value("ui_theme")}

    # 设置页「RAG 配置」（检索、回答流程、对话记忆、知识巡检、模型服务）和「系统配置」（通用）共用这两个接口。
    # 返回每一项的当前值、来源（设置页 / .env / 默认）、默认值和允许范围，以及最近的修改记录。
    @app.get("/settings/runtime", dependencies=[Depends(require_admin)])
    def runtime_settings_get():
        return runtime_config.view(app.state.store.engine)

    # 保存修改：changes 里值为 null 表示恢复默认（回到 .env 或代码默认值）。不合规整批不保存。
    @app.put("/settings/runtime")
    def runtime_settings_save(body: RuntimeSettingsInput, admin=Depends(require_admin)):
        try:
            changed = runtime_config.save(
                app.state.store.engine, body.changes, admin["username"]
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        result = runtime_config.view(app.state.store.engine)
        result["changed"] = changed
        return result

    # 公开审核（只有管理员）：普通用户申请公开、公开文档的新版本都在这里审核，通过后才对所有人生效。
    # 详情里带分片正文和注入规则的检查结果，管理员可以直接看内容，不需要文档对自己可见。
    def review_call(action):
        try:
            return action()
        except reviews.ReviewError as error:
            raise HTTPException(error.status, error.message) from error

    @app.get("/admin/document-reviews", dependencies=[Depends(require_admin)])
    def list_document_reviews(
        status: str = Query("pending", pattern="^(pending|done)$"),
    ):
        return reviews.list_reviews(app.state.store, status)

    @app.get(
        "/admin/document-reviews/{review_id}", dependencies=[Depends(require_admin)]
    )
    def document_review_detail(
        review_id: UUID,
        page: int = Query(1, ge=1),
        page_size: int = Query(10, ge=1, le=50),
    ):
        return review_call(
            lambda: reviews.review_detail(
                app.state.store, str(review_id), page, page_size
            )
        )

    @app.post("/admin/document-reviews/{review_id}/approve")
    def approve_document_review(
        review_id: UUID, body: ReviewApproveInput, admin=Depends(require_admin)
    ):
        return review_call(
            lambda: reviews.approve(
                app.state.store, str(review_id), admin["username"], body.document_id
            )
        )

    @app.post("/admin/document-reviews/{review_id}/reject")
    def reject_document_review(
        review_id: UUID, body: ReviewRejectInput, admin=Depends(require_admin)
    ):
        return review_call(
            lambda: reviews.reject(
                app.state.store, str(review_id), admin["username"], body.note
            )
        )

    # 安全样本（只有管理员）：输入安全检查第二层的向量样本库，查看、添加、删除、确认候选，试一试和误拦检查。
    def injection_samples():
        return app.state.agent.injection_samples

    def injection_view():
        items = injection_samples().items()
        return {
            "categories": INJECTION_CATEGORIES,
            "sources": INJECTION_SOURCES,
            "rules_enabled": runtime_config.value("injection_rules_enabled"),
            "settings": {
                "enabled": runtime_config.value("injection_vector_enabled"),
                "threshold": runtime_config.value("injection_vector_threshold"),
                "action": runtime_config.value("injection_vector_action"),
            },
            "model": {
                "enabled": runtime_config.value("injection_model_enabled"),
                "threshold": runtime_config.value("injection_model_threshold"),
                "action": runtime_config.value("injection_model_action"),
                "health": app.state.agent.injection_model.health(),
            },
            "items": [item for item in items if item.get("status") == "active"],
            "candidates": [item for item in items if item.get("status") == "candidate"],
        }

    @app.get("/security/samples", dependencies=[Depends(require_admin)])
    def list_injection_samples():
        return injection_view()

    @app.post("/security/samples")
    def add_injection_sample(body: InjectionSampleInput, admin=Depends(require_admin)):
        if (
            injection_samples().add(body.text, body.category, user=admin["username"])
            is None
        ):
            raise HTTPException(409, "样本库里已经有这条")
        return injection_view()

    @app.delete("/security/samples/{key}", dependencies=[Depends(require_admin)])
    def delete_injection_sample(key: str):
        if not injection_samples().delete(key):
            raise HTTPException(404, "这条样本不存在")
        return injection_view()

    @app.post("/security/samples/{key}/confirm")
    def confirm_injection_sample(
        key: str, body: InjectionConfirmInput, admin=Depends(require_admin)
    ):
        if injection_samples().confirm(key, body.category, admin["username"]) is None:
            raise HTTPException(404, "这条样本不存在")
        return injection_view()

    # 试一试：一句话先过规则，再列出最相似的几条样本，和线上判断的结果一致。
    @app.post("/security/check", dependencies=[Depends(require_admin)])
    def check_injection(body: InjectionCheckInput):
        try:
            matches = injection_samples().match(app.state.models, body.text, limit=5)
        except Exception as error:
            raise HTTPException(
                503, f"向量服务不可用：{type(error).__name__}"
            ) from error
        guard = app.state.agent.injection_model
        model = None
        if guard.deployed():
            try:
                score, name = guard.score(body.text)
                model = {"score": round(score, 4), "model": name}
            except Exception as error:
                model = {"error": f"{type(error).__name__}: {str(error)[:200]}"}
        return {
            "rules": detect_injection(body.text),
            "matches": matches,
            "threshold": runtime_config.value("injection_vector_threshold"),
            "action": runtime_config.value("injection_vector_action"),
            "model": model,
            "model_threshold": runtime_config.value("injection_model_threshold"),
            "model_action": runtime_config.value("injection_model_action"),
        }

    # 误拦检查：内置的正常问题，加上最近线上没被拦截的问题，逐条和样本比对，列出相似度最高的。
    # 超过阈值的就是换成「拦截」模式后会被误拦的问题；接近阈值的也列出来，供调阈值参考。
    @app.post("/security/false-positives", dependencies=[Depends(require_admin)])
    def injection_false_positives():
        with app.state.store.engine.connect() as connection:
            rows = (
                connection.execute(
                    select(runs.c.question, runs.c.route)
                    .order_by(runs.c.created.desc())
                    .limit(500)
                )
                .mappings()
                .all()
            )
        recent = []
        for row in rows:
            if row["route"] != "blocked" and row["question"] not in recent:
                recent.append(row["question"])
        questions = [("builtin", text) for text in NORMAL_QUESTIONS] + [
            ("recent", text) for text in recent[:200] if text not in NORMAL_QUESTIONS
        ]
        threshold = runtime_config.value("injection_vector_threshold")
        results = []
        try:
            for source, text in questions:
                top = (
                    injection_samples().match(app.state.models, text, limit=1) or [None]
                )[0]
                if top:
                    results.append(
                        {
                            "question": text,
                            "source": source,
                            "score": top["score"],
                            "sample": top["text"],
                            "category": top["category"],
                            "rules": [hit["rule"] for hit in detect_injection(text)],
                        }
                    )
        except Exception as error:
            raise HTTPException(
                503, f"向量服务不可用：{type(error).__name__}"
            ) from error
        results.sort(key=lambda item: -item["score"])
        return {
            "threshold": threshold,
            "checked": len(results),
            "builtin": len(NORMAL_QUESTIONS),
            "recent": len(questions) - len(NORMAL_QUESTIONS),
            "over": sum(1 for item in results if item["score"] >= threshold),
            "items": results[:30],
        }

    # 提示词管理（只有管理员）：查看线上问答和文档导入用到的提示词，保存新版本、回滚到旧版本。
    @app.get("/prompts", dependencies=[Depends(require_admin)])
    def prompt_list():
        return prompts.view(app.state.store.engine)

    @app.get("/prompts/{prompt_id}", dependencies=[Depends(require_admin)])
    def prompt_detail(prompt_id: str):
        result = prompts.detail(app.state.store.engine, prompt_id)
        if result is None:
            raise HTTPException(404, "没有这个提示词")
        return result

    @app.post("/prompts/{prompt_id}/versions")
    def prompt_save(
        prompt_id: str, body: PromptVersionInput, admin=Depends(require_admin)
    ):
        if prompt_id not in prompts.BY_ID:
            raise HTTPException(404, "没有这个提示词")
        try:
            prompts.save(
                app.state.store.engine,
                prompt_id,
                body.text,
                body.note,
                admin["username"],
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        return prompts.detail(app.state.store.engine, prompt_id)

    @app.post("/prompts/{prompt_id}/activate")
    def prompt_activate(
        prompt_id: str, body: PromptActivateInput, admin=Depends(require_admin)
    ):
        if prompt_id not in prompts.BY_ID:
            raise HTTPException(404, "没有这个提示词")
        try:
            prompts.activate(
                app.state.store.engine, prompt_id, body.version, admin["username"]
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        return prompts.detail(app.state.store.engine, prompt_id)

    # 知识巡检：问题里有其他用户的提问和反馈，所有接口只允许管理员调用。
    @app.get("/inspection/issues", dependencies=[Depends(require_admin)])
    def inspection_issues_list(
        status: str | None = Query(None),
        kind: str | None = Query(None),
        reason: str | None = Query(None),
        diagnosis: str | None = Query(None),
        page: int = Query(1, ge=1),
        page_size: int = Query(20, ge=1, le=100),
    ):
        if status is not None and status not in INSPECTION_STATUSES:
            raise HTTPException(422, f"未知状态：{status}")
        if kind is not None and kind not in INSPECTION_KINDS:
            raise HTTPException(422, f"未知问题类型：{kind}")
        if reason is not None and reason != "none" and reason not in CLOSE_REASONS:
            raise HTTPException(422, f"未知原因：{reason}")
        if (
            diagnosis is not None
            and diagnosis != "none"
            and diagnosis not in DIAGNOSIS_CATEGORIES
        ):
            raise HTTPException(422, f"未知诊断结论：{diagnosis}")
        result = list_issues(
            app.state.store,
            status,
            kind,
            page,
            page_size,
            reason=reason,
            days=load_schedule(app.state.store)["days"],
            diagnosis=diagnosis,
        )
        result["running"] = bool(app.state.store.cache.get(INSPECTION_LOCK))
        return result

    @app.get("/inspection/issues/{issue_id}", dependencies=[Depends(require_admin)])
    def inspection_issue_detail(issue_id: str):
        issue = get_issue(app.state.store, issue_id)
        if issue is None:
            raise HTTPException(404, "问题不存在")
        return issue

    @app.patch("/inspection/issues/{issue_id}")
    def inspection_issue_update(
        issue_id: str, body: InspectionIssueInput, admin=Depends(require_admin)
    ):
        if body.status is not None and body.status not in MANUAL_STATUSES:
            raise HTTPException(422, "只能标记为待处理、已处理或无需处理")
        try:
            issue = update_issue(
                app.state.store,
                issue_id,
                body.status,
                body.note,
                admin["username"],
                body.close_reason,
                body.fix_type,
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if issue is None:
            raise HTTPException(404, "问题不存在")
        return issue

    @app.get("/inspection/schedule", dependencies=[Depends(require_admin)])
    def inspection_schedule_get():
        return schedule_view(app.state.store)

    # 保存后由 worker 按新设置执行，不用重启；下一次执行时间从保存时刻算起。
    @app.put("/inspection/schedule")
    def inspection_schedule_put(
        body: InspectionScheduleInput, admin=Depends(require_admin)
    ):
        try:
            save_schedule(app.state.store, body.model_dump(), admin["username"])
        except ValueError as error:
            raise HTTPException(422, str(error))
        return schedule_view(app.state.store)

    # 立即重新检索一个知识缺口：按提问人现在的权限重跑检索，规则和巡检时相同（能检索到就关闭，已处理但仍检索不到就重新打开）。
    # 只检索不生成回答，几秒内完成，所以同步返回结果。
    @app.post("/inspection/issues/{issue_id}/verify")
    def inspection_issue_verify(issue_id: str, admin=Depends(require_admin)):
        try:
            issue = verify_issue(
                app.state.store, app.state.models, issue_id, admin["username"]
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if issue is None:
            raise HTTPException(404, "问题不存在")
        return issue

    # 关联记录上的"重新提问"：以提问人的身份把这条问题完整再问一遍，同步返回新回答（要调用大模型，可能十几秒）。
    @app.post("/inspection/issues/{issue_id}/events/{source}/{source_id}/replay")
    def inspection_event_replay(
        issue_id: str,
        source: Literal["run", "error"],
        source_id: str,
        admin=Depends(require_admin),
    ):
        try:
            entry = replay_event(
                app.state.store,
                app.state.models,
                issue_id,
                source,
                source_id,
                admin["username"],
            )
        except ValueError as error:
            raise HTTPException(422, str(error))
        if entry is None:
            raise HTTPException(404, "记录不存在")
        return entry

    # 把巡检问题加入巡检复测集前的预填内容：几种问法、提问人、期望结果和期望命中的文档。
    @app.get(
        "/inspection/issues/{issue_id}/eval-candidates",
        dependencies=[Depends(require_admin)],
    )
    def inspection_issue_eval_candidates(issue_id: str):
        result = regression.issue_candidates(app.state.store, issue_id)
        if result is None:
            raise HTTPException(404, "问题不存在")
        return result

    # 运行概览：近 N 天按天汇总的问答量、失败、拒答、耗时、Token 和反馈，只有管理员能看。
    @app.get("/overview", dependencies=[Depends(require_admin)])
    def get_overview(days: int = Query(7)):
        if days not in OVERVIEW_RANGES:
            raise HTTPException(422, "只能查看近 7、30 或 90 天")
        return build_overview(app.state.store.engine, days)

    @app.get("/inspection/runs", dependencies=[Depends(require_admin)])
    def inspection_runs_list():
        return {
            "runs": list_inspection_runs(app.state.store),
            "running": bool(app.state.store.cache.get(INSPECTION_LOCK)),
        }

    # 立即巡检：在后台线程执行，前端轮询问题列表的 running 字段等待完成。
    @app.post("/inspection/runs", status_code=202)
    def inspection_run_start(
        body: InspectionRunInput | None = None, admin=Depends(require_admin)
    ):
        if app.state.store.cache.get(INSPECTION_LOCK):
            raise HTTPException(409, "已有巡检正在运行，请稍后再试")
        run_id = str(uuid4())
        # 没有单独指定时，扫描范围和定时巡检的设置保持一致。
        days = (
            body.days if body and body.days else load_schedule(app.state.store)["days"]
        )

        def work():
            try:
                run_inspection(
                    app.state.store,
                    app.state.models,
                    trigger="api",
                    triggered_by=admin["username"],
                    days=days,
                    run_id=run_id,
                )
            except InspectionBusy:
                logger.warning("inspection_busy run_id=%s", run_id)
            except Exception:
                logger.exception("inspection_run_failed run_id=%s", run_id)

        thread = Thread(target=work, daemon=True)
        app.state.inspection_thread = thread
        thread.start()
        return {"id": run_id, "status": "running"}

    # 知识图谱的接口（app/api/graph_routes.py）。
    app.include_router(graph_routes.build_router(current_user, identity, require_admin))

    return app


app = create_app()
