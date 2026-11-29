import type {
  GraphReviewReport,
  GraphReviewChoice,
  GraphReviewEntity,
} from "../types/api/graphReviews";
import { request } from "./request";
import type { GraphBuild } from "../types/api/graphBuild";

export function getGraphReview(documentId: string) {
  return request<{
    report: GraphReviewReport | null;
    can_confirm: boolean;
    build_status: string | null;
  }>(`/documents/${documentId}/graph/review`);
}
export function decideGraphReview(
  documentId: string,
  buildId: string,
  proposalIds: string[],
  decision: "approved" | "rejected" | null,
) {
  return request<GraphReviewReport>(
    `/documents/${documentId}/graph/review/decide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        build_id: buildId,
        proposal_ids: proposalIds,
        decision,
      }),
    },
  );
}
// 停止检查：已经判断完的保留；继续检查：只判断还没判断的。
export function stopGraphReview(documentId: string) {
  return request<GraphReviewReport>(
    `/documents/${documentId}/graph/review/stop`,
    { method: "POST" },
  );
}
export function continueGraphReview(documentId: string) {
  return request<GraphReviewReport>(
    `/documents/${documentId}/graph/review/continue`,
    { method: "POST" },
  );
}
// 只重试判断失败的组，其他组的判断和人工决定保留。
export function retryFailedGraphReview(documentId: string) {
  return request<GraphReviewReport>(
    `/documents/${documentId}/graph/review/retry-failed`,
    { method: "POST" },
  );
}
// 按当前所有已批准的建议重写图谱（不调用模型）。
export function rewriteGraphReview(
  documentId: string,
  buildId: string,
  resolutions: Record<string, GraphReviewChoice> = {},
) {
  return request<GraphBuild>(`/documents/${documentId}/graph/review/rewrite`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ build_id: buildId, resolutions }),
  });
}
export function retryGraphReview(documentId: string) {
  return request<GraphBuild>(`/documents/${documentId}/graph/review/retry`, {
    method: "POST",
  });
}
// 人工合并：搜这份文档的全部实体（按名字或描述），或按编号取。
export function searchGraphReviewEntities(
  documentId: string,
  query: string,
  ids: string[] = [],
) {
  const params = new URLSearchParams({ q: query, ids: ids.join(",") });
  return request<{ items: GraphReviewEntity[] }>(
    `/documents/${documentId}/graph/review/entities?${params}`,
  );
}
// 人工添加一条合并（添加即批准），到第 4 步确认后写入图谱。
// 往已有合并结果里加实体时，ids 带上结果里的一个实体，会按共享实体接到那个结果上。
export function addGraphReviewManual(
  documentId: string,
  buildId: string,
  ids: string[],
  name: string,
  type: string,
  reason = "",
) {
  return request<GraphReviewReport>(
    `/documents/${documentId}/graph/review/manual`,
    {
      method: "POST",
      body: JSON.stringify({ build_id: buildId, ids, name, type, reason }),
    },
  );
}
