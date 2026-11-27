import type {
  InspectionIssueDetail,
  InspectionReplay,
  InspectionDiagnosisCategory,
} from "./inspectionDetails";
import type { FeedbackReason } from "./feedback";
import type { EvalSetExpect, EvalSetDocument } from "./evalRegression";
import { request } from "./request";

// 知识巡检（只有管理员可见）：从问答日志合并出来的问题。
export type InspectionKind =
  | "knowledge_gap"
  | "suspect_content"
  | "system_error"
  | "parse_quality";
export type InspectionStatus = "open" | "handled" | "resolved" | "ignored";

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
