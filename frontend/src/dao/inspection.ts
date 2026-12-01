import type {
  InspectionKind,
  InspectionStatus,
  InspectionFixType,
  InspectionCloseReason,
  InspectionIssueFull,
  InspectionIssuePage,
  EvalCandidates,
} from "../types/api/inspection";
import type {
  InspectionReplay,
  InspectionDiagnosisCategory,
} from "../types/api/inspectionDetails";

import { request } from "./request";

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

// 把巡检问题加入回归集前的预填内容。
export function getInspectionEvalCandidates(issueId: string) {
  return request<EvalCandidates>(
    `/inspection/issues/${encodeURIComponent(issueId)}/eval-candidates`,
  );
}
