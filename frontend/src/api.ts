import { authorizedFetch, type AuthUser } from "./dao/auth";
import { request } from "./dao/request";
import type { FeedbackReason } from "./dao/feedback";

import type { EvalSetExpect, EvalSetDocument } from "./dao/evalRegression";

export {
  clearTokens,
  login,
  logout,
  LOGOUT_EVENT,
  storedUser,
  type AuthUser,
} from "./dao/auth";
export { request } from "./dao/request";
export * from "./dao/agent";
export * from "./dao/chat";
export * from "./dao/chatSessions";
export * from "./dao/feedback";
export * from "./dao/retrievalTypes";
export * from "./dao/documentTypes";
export * from "./dao/documents";
export * from "./dao/documentChunks";
export * from "./dao/documentUpload";
export * from "./dao/documentReviews";
export * from "./dao/graphChunkTypes";
export * from "./dao/graphRetrievalTypes";
export * from "./dao/graphBuild";
export * from "./dao/graphBrowse";
export * from "./dao/graphTasks";
export * from "./dao/graphReviews";
export * from "./dao/graphChecks";
export * from "./dao/graphExperiments";
export * from "./dao/evalDataset";
export * from "./dao/evalEvidence";
export * from "./dao/evalQuestions";
export * from "./dao/evalAgentResults";
export * from "./dao/evalMetrics";
export * from "./dao/evalRunConfig";
export * from "./dao/evalRuns";
export * from "./dao/evalBatches";
export * from "./dao/evalCorpus";
export * from "./dao/evalSuites";
export * from "./dao/evalSuiteResults";
export * from "./dao/evalRegression";
export * from "./dao/evalTemplates";
export * from "./dao/runtimeSettings";
export * from "./dao/evalRetrievalResults";

export type Group = { id: string; name: string };
export function listGroups() {
  return request<{ groups: Group[] }>("/groups");
}

export function listUsers() {
  return request<{ users: AuthUser[] }>("/admin/users");
}

export function createUser(payload: {
  username: string;
  password: string;
  is_admin: boolean;
  groups: string[];
}) {
  return request<AuthUser>("/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateUser(
  username: string,
  payload: {
    password?: string;
    is_admin?: boolean;
    disabled?: boolean;
    groups?: string[];
  },
) {
  return request<AuthUser>(`/admin/users/${encodeURIComponent(username)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function createGroup(payload: Pick<Group, "name">) {
  return request<Group>("/admin/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateGroup(id: string, payload: Pick<Group, "name">) {
  return request<Group>(`/admin/groups/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteGroup(id: string) {
  return request<{ id: string }>(`/admin/groups/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// 知识巡检（只有管理员可见）：从问答日志合并出来的问题。
export type InspectionKind =
  | "knowledge_gap"
  | "suspect_content"
  | "system_error"
  | "parse_quality";
export type InspectionStatus = "open" | "handled" | "resolved" | "ignored";
export type InspectionIssueDetail = {
  signals?: Record<string, number>;
  questions?: string[];
  missing?: { text: string; count: number }[];
  comments?: string[];
  chunk_key?: string;
  document_title?: string;
  preview?: string;
  doc_key?: string;
  cited?: number;
  negative_rate?: number;
  last_step?: string;
  last_step_label?: string;
  error?: string;
  status_code?: number;
  resolution?: string;
  // 拒答分类：离线重跑检索得出的结论，只有知识缺口有。
  diagnosis?: InspectionDiagnosis;
  // 标记已处理后验证没通过时的说明。
  verification?: { passed: boolean; at: string; message: string };
  reopened?: {
    at: string;
    previous_status: InspectionStatus;
    new_occurrences: number;
  };
  // 系统问题最近一次重新提问验证的结果。
  recheck?: InspectionRecheck;
  // 关联记录上"重新提问"的最近一次结果，键是 "run:编号" 或 "error:编号"。
  replays?: Record<string, InspectionReplay>;
  // 解析质量：检查的是哪份文档的哪个版本、分片数和字数、发现的问题。
  filename?: string;
  version?: number;
  chunks?: number;
  chars?: number;
  checked?: string;
  checked_by?: string;
  problems?: InspectionParseProblem[];
};
export type InspectionParseProblem = {
  code: "empty" | "garbled" | "spaced" | "repeated" | "fragments";
  label: string;
  value: number;
  message: string;
  examples: string[];
};
export type InspectionRecheck = {
  at: string;
  trigger: "inspection" | "manual";
  by: string | null;
  question: string;
  owner: string;
  passed: boolean;
  message: string;
  answer?: string;
  route?: string;
  error?: string;
};
// 以提问人的身份把问题完整再问一遍的结果；出错时只有 error。
export type InspectionReplay = {
  at: string;
  by: string;
  question: string;
  owner: string;
  answer?: string;
  route?: string;
  refused?: boolean;
  top_score?: number | null;
  citation?: { passed: boolean; reason: string | null } | null;
  duration_ms?: number | null;
  sources?: { id: string; title: string; score?: number | null }[];
  error?: string;
};
export type InspectionDiagnosisCategory =
  | "answerable"
  | "permission"
  | "routing"
  | "retrieval"
  | "content"
  | "out_of_scope"
  | "unknown";
export type InspectionDiagnosisDocument = {
  title: string;
  doc_key: string;
  owner: string;
  visibility: string;
  visibility_label?: string | null;
  groups: string[];
  score?: number | null;
};
// 重新检索时得分最高的几段资料：scope=mine 是按提问人权限检索到的，all 是全库检索到、提问人看不到的。
export type InspectionDiagnosisChunk = {
  chunk_id: string;
  scope: "mine" | "all";
  title: string;
  version?: number | null;
  page_start?: number | null;
  heading?: string | null;
  score: number;
  passed: boolean;
  visible: boolean;
  text: string;
  truncated: boolean;
};
export type InspectionDiagnosis = {
  category: InspectionDiagnosisCategory;
  label: string;
  checked_at: string;
  counts: Partial<Record<InspectionDiagnosisCategory, number>>;
  thresholds?: { min_score: number; near_miss: number; out_of_scope: number };
  // inspection：巡检时自动验证；manual：管理员点了"重新检索"。
  trigger?: "inspection" | "manual";
  checked_by?: string | null;
  questions: {
    question: string;
    owner: string;
    category: InspectionDiagnosisCategory;
    label: string;
    reason?: string;
    user_top: number | null;
    full_top: number | null;
    documents: InspectionDiagnosisDocument[];
    chunks?: InspectionDiagnosisChunk[];
    // 问题提到了业务数据时，用当前的意图识别和分流规则判断会分到哪里；rerouted 表示现在会分到数据查询。
    routing?: {
      route: string;
      route_label: string;
      classifier?: string | null;
      reason?: string | null;
      data_types: string[];
    };
    rerouted?: boolean;
  }[];
};
export type InspectionFixType =
  | "add_content"
  | "update_content"
  | "fix_parsing"
  | "grant_permission"
  | "tune_retrieval"
  | "tune_routing"
  | "update_prompt"
  | "fix_system"
  | "other";
export type InspectionCloseReason =
  | "out_of_scope"
  | "by_design_permission"
  | "not_covered"
  | "invalid_feedback"
  | "transient"
  | "other";
// 页面顶部统计：最近 N 天没答上来的问答，按所属问题的处理结果分组。
export type InspectionGapSummary = {
  days: number;
  total: number;
  reasonable: number;
  reasonable_by_reason: Partial<Record<InspectionCloseReason, number>>;
  other_ignored: number;
  resolved: number;
  pending: number;
};
export type InspectionIssue = {
  id: string;
  kind: InspectionKind;
  kind_label: string;
  status: InspectionStatus;
  status_label: string;
  title: string;
  occurrences: number;
  users: number;
  detail: InspectionIssueDetail;
  note: string | null;
  status_by: string | null;
  status_updated: string | null;
  first_seen: string;
  last_seen: string;
  created: string;
  updated: string;
  // 无需处理的原因（status=ignored 时有值）；suggested 是标记无需处理时默认选中的原因。
  close_reason: InspectionCloseReason | null;
  close_reason_label: string | null;
  suggested_close_reason: InspectionCloseReason;
  // 已处理时选的修复方式（验证后变成已解决或重新打开时保留）；suggested 是标记已处理时默认选中的修复方式。
  fix_type: InspectionFixType | null;
  fix_type_label: string | null;
  suggested_fix_type: InspectionFixType;
};
export type InspectionEvent = {
  source: "run" | "error";
  source_id: string;
  owner: string;
  signals: string[];
  created: string;
  question?: string;
  answer?: string;
  top_score?: number | null;
  // 最终交给模型的资料段数。
  returned?: number | null;
  // 被相关度阈值挡掉、没交给模型的资料里得分最高的一段。
  filtered?: {
    chunk_id: string;
    title: string | null;
    heading?: string | null;
    version?: number | null;
    page_start?: number | null;
    score: number;
    min_score?: number | null;
    text: string;
    truncated: boolean;
  }[];
  // 引用检查明细；回答被拦截时带模型原话。记录这项信息之前的问答为空。
  citation?: {
    passed: boolean;
    reason: "no_citation" | "unknown_source" | null;
    source_ids: string[];
    cited: string[];
    unknown: string[];
    raw_answer?: string;
  } | null;
  // 调用摘要：调用的模型及用途、重排模型、提示词版本、Token 用量、总耗时。
  call?: {
    models: { name: string; steps: string[] }[];
    rerank_model?: string | null;
    prompt_version?: string | null;
    token_usage?: {
      input?: number | null;
      output?: number | null;
      total?: number | null;
    } | null;
    duration_ms?: number | null;
  };
  // 交给模型的资料原文，按 S1、S2… 排列。
  sources?: {
    id: string;
    title: string;
    heading?: string | null;
    page_start?: number | null;
    version?: number | null;
    score?: number | null;
    text: string;
    truncated: boolean;
  }[];
  missing?: string[];
  feedback?: {
    rating: number;
    reason: FeedbackReason | null;
    comment: string | null;
  } | null;
  error?: string;
  last_step?: string | null;
  status_code?: number;
};
export type InspectionIssueFull = InspectionIssue & {
  events: InspectionEvent[];
  verify_result?: Record<string, number>;
};
export type InspectionRun = {
  id: string;
  status: "running" | "completed" | "failed";
  trigger: "cli" | "api" | "schedule";
  triggered_by: string | null;
  since: string;
  summary: Record<string, number>;
  error: string | null;
  started: string;
  finished: string | null;
};
export type InspectionIssuePage = {
  items: InspectionIssue[];
  total: number;
  page: number;
  page_size: number;
  status_counts: Partial<Record<InspectionStatus, number>>;
  kind_counts: Partial<Record<InspectionKind, number>>;
  reason_counts: Partial<Record<InspectionCloseReason | "none", number>>;
  // 知识缺口按拒答分类结论计数（none 是还没诊断过的），diagnoses 是结论的中文名。
  diagnosis_counts: Partial<
    Record<InspectionDiagnosisCategory | "none", number>
  >;
  diagnoses: Record<InspectionDiagnosisCategory, string>;
  gap_summary: InspectionGapSummary;
  close_reasons: Record<InspectionCloseReason, string>;
  fix_types: Record<InspectionFixType, string>;
  last_run: InspectionRun | null;
  running: boolean;
  kinds: Record<InspectionKind, string>;
  statuses: Record<InspectionStatus, string>;
  signals: Record<string, string>;
};

export function listInspectionIssues(params: {
  status?: InspectionStatus | null;
  kind?: InspectionKind | null;
  reason?: InspectionCloseReason | "none" | null;
  diagnosis?: InspectionDiagnosisCategory | "none" | null;
  page?: number;
}) {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.kind) query.set("kind", params.kind);
  if (params.reason) query.set("reason", params.reason);
  if (params.diagnosis) query.set("diagnosis", params.diagnosis);
  query.set("page", String(params.page ?? 1));
  return request<InspectionIssuePage>(`/inspection/issues?${query.toString()}`);
}

export function getInspectionIssue(issueId: string) {
  return request<InspectionIssueFull>(
    `/inspection/issues/${encodeURIComponent(issueId)}`,
  );
}

// 手动标记状态（待处理 / 已处理 / 已忽略）或修改备注；已解决只由巡检自动设置。
export function updateInspectionIssue(
  issueId: string,
  payload: {
    status?: "open" | "handled" | "ignored";
    note?: string;
    close_reason?: InspectionCloseReason;
    fix_type?: InspectionFixType;
  },
) {
  return request<InspectionIssueFull>(
    `/inspection/issues/${encodeURIComponent(issueId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

// 定时巡检设置：daily 每天 time 执行，interval 每隔 interval_hours 小时；days 是扫描最近多少天的问答。
export type InspectionSchedule = {
  enabled: boolean;
  mode: "daily" | "interval";
  time: string;
  interval_hours: number;
  days: number;
  updated?: string | null;
  updated_by?: string | null;
};
export type InspectionScheduleView = {
  schedule: InspectionSchedule;
  next_run: string | null;
  last_scheduled_run: string | null;
  timezone: string;
};

export function getInspectionSchedule() {
  return request<InspectionScheduleView>("/inspection/schedule");
}

export function saveInspectionSchedule(
  payload: Pick<
    InspectionSchedule,
    "enabled" | "mode" | "time" | "interval_hours" | "days"
  >,
) {
  return request<InspectionScheduleView>("/inspection/schedule", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// 立即重新检索一个知识缺口，同步返回更新后的问题。
export function verifyInspectionIssue(issueId: string) {
  return request<InspectionIssueFull>(
    `/inspection/issues/${encodeURIComponent(issueId)}/verify`,
    { method: "POST" },
  );
}

// 关联记录上的"重新提问"：以提问人的身份完整再问一遍，要调用大模型，可能需要十几秒。
export function replayInspectionEvent(
  issueId: string,
  source: "run" | "error",
  sourceId: string,
) {
  return request<InspectionReplay>(
    `/inspection/issues/${encodeURIComponent(issueId)}/events/${source}/${encodeURIComponent(sourceId)}/replay`,
    { method: "POST" },
  );
}

export type EvalCandidates = {
  issue_id: string;
  kind: InspectionKind;
  candidates: {
    question: string;
    original: string;
    asker: string;
    in_sets: string[];
  }[];
  expect: EvalSetExpect;
  documents: EvalSetDocument[];
  hint: string;
};

// 把巡检问题加入回归集前的预填内容。
export function getInspectionEvalCandidates(issueId: string) {
  return request<EvalCandidates>(
    `/inspection/issues/${encodeURIComponent(issueId)}/eval-candidates`,
  );
}

// 立即巡检，在服务端后台执行；完成后问题列表的 running 变为 false。
export function startInspection(days?: number) {
  return request<{ id: string; status: string }>("/inspection/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(days ? { days } : {}),
  });
}

// 设置页：当前生效的聊天模型配置，密钥只返回脱敏值。
export type LLMSettings = {
  model_mode: string;
  provider: string;
  base_url: string;
  model: string;
  api_key_masked: string;
  has_api_key: boolean;
  source: "env" | "settings";
  updated: string | null;
  profiles: LLMProfile[];
};
export type LLMProfile = {
  provider: string;
  base_url: string;
  model: string;
  api_key_masked: string;
  has_api_key: boolean;
  updated: string | null;
  is_active: boolean;
  has_changes: boolean;
};
export type LLMSettingsInput = {
  provider: string;
  base_url: string;
  model: string;
  api_key?: string | null;
  activate?: boolean;
};

export function getLLMSettings() {
  return request<LLMSettings>("/settings/llm").then((value) => ({
    ...value,
    // 兼容旧版静态快照；快照只包含当前配置，且不包含真实密钥。
    profiles:
      value.profiles ??
      (value.has_api_key
        ? [{ ...value, is_active: true, has_changes: false }]
        : []),
  }));
}

export function listLLMModels(
  payload: Pick<LLMSettingsInput, "provider" | "base_url" | "api_key">,
  signal?: AbortSignal,
) {
  return request<{ models: string[] }>("/settings/llm/models", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
}

export function activateLLMProfile(provider: string) {
  return request<LLMSettings>("/settings/llm/activate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider }),
  });
}

// activate=false 只保存厂商配置，否则保存并立即启用。
export function saveLLMSettings(payload: LLMSettingsInput) {
  return request<LLMSettings>("/settings/llm", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// 只发一次很短的请求检查配置是否可用，不保存。
export function testLLMSettings(payload: LLMSettingsInput) {
  return request<{ ok: boolean; latency_ms: number; reply: string }>(
    "/settings/llm/test",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

// ---- 系统参数 ----
// 设置页「系统参数」：每一项的当前值、来源（settings 设置页 / env .env / default 代码默认值）、默认值和允许范围。
// 字段和数据类型配置来自后端 app/business/definitions.py，页面上的表格列、表单和校验提示都按它生成。
export type DataAction = "read" | "create" | "update" | "delete";
export type DataField = {
  name: string;
  label: string;
  type: "string" | "text" | "int" | "float" | "enum" | "date" | "ref";
  required?: boolean;
  options?: string[];
  tones?: Record<string, string>;
  ref?: string;
  derived?: boolean;
  sensitive?: boolean;
  default?: string | number;
  min?: number;
  max?: number;
  max_length?: number;
};
export type DataType = {
  key: string;
  label: string;
  description: string;
  id_prefix: string;
  display: string;
  examples: string[];
  fields: DataField[];
  permissions: DataAction[];
};
export type DataValue = string | number | null;
export type DataRow = Record<string, DataValue> & {
  id: string;
  source: "manual" | "ai";
  batch_id: string | null;
  created_by: string;
  created: string;
};
export type DataPage = {
  items: DataRow[];
  total: number;
  page: number;
  page_size: number;
};
export type DataPreviewRow = {
  values: Record<string, DataValue>;
  labels: Record<string, string>;
  errors: Record<string, string>;
};
export type DataPreview = {
  rows: DataPreviewRow[];
  generator: "llm" | "template";
  note: string;
  label: string;
};
export type DataPermissionRow = {
  group_id: string;
  data_type: string;
  can_read: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
};

// 业务数据接口校验失败时除了总的原因，还按字段返回原因（errors），表单要把它们标在对应输入框上；
// 通用的 request 只保留 detail，所以这里单独处理。
export class DataRequestError extends Error {
  errors: Record<string, string>;
  constructor(message: string, errors: Record<string, string>) {
    super(message);
    this.errors = errors;
  }
}

async function dataRequest<T>(
  path: string,
  method = "GET",
  payload?: unknown,
): Promise<T> {
  const options: RequestInit = { method };
  if (payload !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(payload);
  }
  const response = await authorizedFetch(path, options);
  if (!response.ok) {
    const body = await response
      .json()
      .catch(() => ({ detail: response.statusText }));
    const detail =
      typeof body.detail === "string"
        ? body.detail
        : `请求失败：${response.status}`;
    throw new DataRequestError(detail, body.errors ?? {});
  }
  return response.json() as Promise<T>;
}

export function listDataTypes() {
  return dataRequest<{ types: DataType[] }>("/data/types");
}

export function listDataRecords(
  dataType: string,
  params: {
    q?: string;
    source?: string;
    sort?: string;
    direction?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  },
) {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.source) query.set("source", params.source);
  if (params.sort) query.set("sort", params.sort);
  if (params.direction) query.set("direction", params.direction);
  query.set("page", String(params.page ?? 1));
  query.set("page_size", String(params.pageSize ?? 20));
  return dataRequest<DataPage>(`/data/${dataType}/records?${query.toString()}`);
}

export function listDataOptions(dataType: string, q = "") {
  return dataRequest<{ options: { id: string; label: string }[] }>(
    `/data/${dataType}/options?q=${encodeURIComponent(q)}`,
  );
}

export function createDataRecord(
  dataType: string,
  values: Record<string, DataValue>,
) {
  return dataRequest<{ id: string }>(`/data/${dataType}/records`, "POST", {
    values,
  });
}

export function updateDataRecord(
  dataType: string,
  id: string,
  values: Record<string, DataValue>,
) {
  return dataRequest<{ id: string }>(
    `/data/${dataType}/records/${encodeURIComponent(id)}`,
    "PATCH",
    { values },
  );
}

export function deleteDataRecord(dataType: string, id: string) {
  return dataRequest<{ id: string }>(
    `/data/${dataType}/records/${encodeURIComponent(id)}`,
    "DELETE",
  );
}

// AI 生成只返回预览，不写库；确认后调用 commitDataBatch 写入。
export function generateDataPreview(
  dataType: string,
  count: number,
  prompt: string,
) {
  return dataRequest<DataPreview>(`/data/${dataType}/generate`, "POST", {
    count,
    prompt,
  });
}

export function commitDataBatch(
  dataType: string,
  rows: Record<string, DataValue>[],
) {
  return dataRequest<{
    batch_id: string;
    created: string[];
    failed: {
      index: number;
      message: string;
      errors: Record<string, string>;
    }[];
  }>(`/data/${dataType}/batches`, "POST", { rows });
}

export function deleteDataBatch(dataType: string, batchId: string) {
  return dataRequest<{ deleted: number }>(
    `/data/${dataType}/batches/${encodeURIComponent(batchId)}`,
    "DELETE",
  );
}

export function getDataPermissions() {
  return dataRequest<{
    types: { key: string; label: string }[];
    permissions: DataPermissionRow[];
  }>("/admin/data-permissions");
}

export function saveDataPermission(payload: {
  group_id: string;
  data_type: string;
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
}) {
  return dataRequest<DataPermissionRow>(
    "/admin/data-permissions",
    "PUT",
    payload,
  );
}

// 运行概览：近 N 天按天汇总的问答量、失败、拒答、耗时、Token 和反馈（GET /overview）。
// 会话记忆（GET /memory/sessions、/memory/sessions/{id}）：只能看自己的会话。
export type MemoryTurnText = { question: string; answer: string };
export type MemorySessionBrief = {
  session_id: string;
  title: string;
  turns: number;
  compressions: number;
  memory_tokens: number;
  message_count: number;
  snapshots: number | null;
  bytes: number | null;
  last_active: string | null;
};
export type MemorySessionList = {
  items: MemorySessionBrief[];
  trigger_tokens: number;
  keep_tokens: number;
  backend?: string;
};
export type MemoryTimelineTurn = {
  index: number;
  run_id: string;
  created: string;
  question: string;
  rewritten: string | null;
  route: string | null;
  entered: boolean | null;
  skip_reason?: string | null;
  memory_tokens: number | null;
  messages_before: number | null;
  compressed: boolean;
  summary: string | null;
  kept_turns: MemoryTurnText[] | null;
  compressed_turns?: (MemoryTurnText & { round?: number })[] | null;
  kept_rounds?: number[];
  previous_summary?: string | null;
};
export type MemorySessionDetail = {
  session_id: string;
  title: string;
  last_order: string | null;
  trigger_tokens: number;
  keep_tokens: number;
  current: {
    summary: string;
    summary_tokens: number | null;
    turns: MemoryTurnText[];
    message_count: number;
    estimated_tokens: number;
  };
  timeline: MemoryTimelineTurn[];
  storage: {
    snapshots?: number | null;
    bytes?: number | null;
    backend: string;
  };
};

export function listMemorySessions() {
  return request<MemorySessionList>("/memory/sessions");
}

export function getMemorySession(sessionId: string) {
  return request<MemorySessionDetail>(
    `/memory/sessions/${encodeURIComponent(sessionId)}`,
  );
}

// 提示词管理（GET /prompts、/prompts/{id}，POST 保存新版本、改用某个版本）：只有管理员。
export type PromptGroup = { key: string; label: string; description: string };
export type PromptBrief = {
  id: string;
  group: string;
  label: string;
  where: string;
  active_version: number;
  active_label: string;
  versions: number;
  updated: string | null;
};
export type PromptVersion = {
  version: number;
  label: string;
  text: string;
  note: string;
  created_by: string | null;
  created: string | null;
};
export type PromptPart =
  | "instructions"
  | "locked"
  | { input: string; template: string };
export type PromptBox = { title: string; parts: PromptPart[] };
export type PromptDetail = {
  id: string;
  group: string;
  label: string;
  where: string;
  input: string;
  locked: string;
  locked_reason: string;
  note: string;
  locked_label: string;
  locked_display: string;
  boxes: PromptBox[];
  active_version: number;
  active_label: string;
  activated_by: string | null;
  activated_at: string | null;
  versions: PromptVersion[];
};

export function listPrompts() {
  return request<{ groups: PromptGroup[]; items: PromptBrief[] }>("/prompts");
}

export function getPrompt(id: string) {
  return request<PromptDetail>(`/prompts/${encodeURIComponent(id)}`);
}

export function savePromptVersion(id: string, text: string, note: string) {
  return request<PromptDetail>(`/prompts/${encodeURIComponent(id)}/versions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, note }),
  });
}

export function activatePromptVersion(id: string, version: number) {
  return request<PromptDetail>(`/prompts/${encodeURIComponent(id)}/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ version }),
  });
}

// 长期记忆（GET /memory/long 等）：跨会话记住的用户偏好、身份和长期关注的主题，只能看、改自己的。
export type LongMemoryItem = {
  id: string;
  content: string;
  category: string;
  created?: string;
  updated?: string;
  source_session?: string;
  source_run?: string;
};
export type LongMemoryChanges = {
  added: string[];
  updated: ({ before: string; after: string } | string)[];
  deleted: string[];
  ignored?: { content: string; reason: string }[];
};
export type LongMemoryLog = {
  run_id: string | null;
  session_id?: string;
  question?: string;
  status: "pending" | "changed" | "none" | "skipped" | "failed";
  reason?: string;
  model?: string | null;
  changes?: LongMemoryChanges;
  total?: number;
  duration_ms?: number;
  created: string;
  updated?: string;
};
export type LongMemoryView = {
  enabled: boolean;
  global_enabled: boolean;
  max_items: number;
  categories: Record<string, string>;
  items: LongMemoryItem[];
  logs: LongMemoryLog[];
  log_limit: number;
};

export function getLongMemory() {
  return request<LongMemoryView>("/memory/long");
}

export function setLongMemoryEnabled(enabled: boolean) {
  return request<LongMemoryView>("/memory/long/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
}

export function deleteLongMemory(id: string) {
  return request<LongMemoryView>(
    `/memory/long/items/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export function clearLongMemory() {
  return request<LongMemoryView>("/memory/long/items", { method: "DELETE" });
}

// 安全样本（只有管理员）：输入安全检查第二层的向量样本库。
export type InjectionSample = {
  id: string;
  text: string;
  category: string;
  source: string;
  status: "active" | "candidate";
  created: string;
  created_by?: string | null;
  rules?: string[];
};
export type GuardHealth = {
  status: "ready" | "loading" | "failed" | "unreachable" | "missing";
  error?: string | null;
  model?: string;
};
export type InjectionView = {
  categories: Record<string, string>;
  sources: Record<string, string>;
  rules_enabled: boolean;
  settings: { enabled: boolean; threshold: number; action: "log" | "block" };
  model: {
    enabled: boolean;
    threshold: number;
    action: "log" | "block";
    health: GuardHealth;
  };
  items: InjectionSample[];
  candidates: InjectionSample[];
};
export type InjectionMatch = {
  id: string;
  text: string;
  category: string;
  score: number;
};
export type InjectionCheck = {
  rules: { rule: string; text: string }[];
  matches: InjectionMatch[];
  threshold: number;
  action: "log" | "block";
  model: { score?: number; model?: string; error?: string } | null;
  model_threshold: number;
  model_action: "log" | "block";
};
export type InjectionFalsePositives = {
  threshold: number;
  checked: number;
  builtin: number;
  recent: number;
  over: number;
  items: {
    question: string;
    source: "builtin" | "recent";
    score: number;
    sample: string;
    category: string;
    rules: string[];
  }[];
};

export function getInjectionSamples() {
  return request<InjectionView>("/security/samples");
}

export function addInjectionSample(text: string, category: string) {
  return request<InjectionView>("/security/samples", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, category }),
  });
}

export function deleteInjectionSample(id: string) {
  return request<InjectionView>(`/security/samples/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function confirmInjectionSample(id: string, category: string) {
  return request<InjectionView>(
    `/security/samples/${encodeURIComponent(id)}/confirm`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category }),
    },
  );
}

export function checkInjection(text: string) {
  return request<InjectionCheck>("/security/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

export function checkFalsePositives() {
  return request<InjectionFalsePositives>("/security/false-positives", {
    method: "POST",
  });
}
