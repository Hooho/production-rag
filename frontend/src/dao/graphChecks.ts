import type {
  CheckStepName,
  CheckSummary,
  CheckReport,
} from "../types/api/graphChecks";
import { request } from "./request";

export function getCheckSummary(documentId: string) {
  return request<{
    build_id: string | null;
    can_confirm?: boolean;
    steps: Partial<Record<CheckStepName, CheckSummary>>;
  }>(`/documents/${documentId}/graph/check`);
}

export function getCheckDetail(documentId: string, step: CheckStepName) {
  return request<{
    report: CheckReport | null;
    build_id: string | null;
    can_confirm: boolean;
  }>(`/documents/${documentId}/graph/check/${step}`);
}

export function startCheck(
  documentId: string,
  step: CheckStepName,
  buildId: string,
  params: Record<string, unknown> = {},
) {
  return request<CheckReport>(
    `/documents/${documentId}/graph/check/${step}/start`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ build_id: buildId, params }),
    },
  );
}

export function checkAction(
  documentId: string,
  step: CheckStepName,
  action: "judge" | "stop" | "write" | "skip" | "retry-failed" | "rejudge",
  buildId: string,
) {
  return request<CheckReport>(
    `/documents/${documentId}/graph/check/${step}/${action}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ build_id: buildId }),
    },
  );
}

export function decideCheck(
  documentId: string,
  step: CheckStepName,
  buildId: string,
  itemIds: string[],
  decision: "accept" | "reject" | null,
  edit?: Record<string, unknown> | null,
) {
  return request<CheckReport>(
    `/documents/${documentId}/graph/check/${step}/decide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        build_id: buildId,
        item_ids: itemIds,
        decision,
        edit: edit ?? null,
      }),
    },
  );
}
