import { request } from "./request";
import type { GraphBuild } from "./graphBuild";

export type GraphReviewReport = {
  build_id: string;
  // queued 排队 / running 模型判断中 / stopped 已停止（可以继续）/ ready 可以逐条决定 / rewriting 正在重写图谱 / failed / idle 未开始
  status: string;
  // 这次检查开始的时间（进度条算已用时间）。
  started?: string;
  // 前面的检查步骤写入了新结果，这一步需要重新检查。
  stale?: boolean;
  error?: string;
  // 这次检查用的提示词版本（graph_review@v2）和全文；检查开始时定下，之后改提示词要「重新检查」才用新版本。
  prompt_tag?: string;
  system_prompt?: string;
  // 上次「按确认结果重写图谱」应用到图谱上的合并结果；之后每次写入图谱都按它应用。
  applied?: {
    groups: (GraphReviewChoice & {
      key: string;
      ids: string[];
      proposal_ids: string[];
      reason: string;
    })[];
    approved_ids: string[];
    by: string;
    at: string;
    records:
      | {
          id: string;
          status: string;
          name: string;
          type: string;
          from_names?: string[];
          mention_count?: number;
          relation_count?: number;
          type_corrections?: number;
          proposal_ids?: string[];
          reason: string;
        }[]
      | null;
  };
  approved_by?: string;
  approved_at?: string;
  approved_ids?: string[];
  resolutions?: Record<string, GraphReviewChoice>;
  // 人工逐条（或批量）记录的决定，「完成确认」时统一执行；键是建议编号「组号:序号」。
  decisions?: Record<
    string,
    { decision: "approved" | "rejected"; by: string; at: string }
  >;
  // 人工添加的合并（m1、m2……），添加即批准，提案编号是「m1:0」；manual_entities 是它们用到的实体卡片。
  manual?: {
    id: string;
    ids: string[];
    name: string;
    type: string;
    reason: string;
    by: string;
    at: string;
  }[];
  manual_entities?: Record<string, GraphReviewEntity>;
  scan?: {
    duration_ms?: number;
    status: string;
    entity_count: number;
    candidate_count: number;
    // 怎么找出候选：用哪个向量模型、拿什么文字算、门槛多少。旧报告没有。
    method?: {
      embedding: { mode: string; model: string; semantic: boolean } | null;
      text_format: string;
      metric: string;
      grouping?: string;
      top_k: number;
      min_similarity: number;
      max_group_size?: number;
      max_groups?: number;
      max_pairs?: number;
      error?: string;
    };
    stats?: {
      same_name: number;
      similar: number;
      total?: number;
      similar_total?: number;
    };
    candidates: {
      id: string;
      kind?: "same_name" | "similar";
      similarity?: number;
      similarity_max?: number;
      texts?: string[];
      // 组里两两的相似度：[第几个实体, 第几个实体, 分数]
      pairs?: [number, number, number][];
      ranks?: number[];
      reason: string;
      entities: GraphReviewEntity[];
    }[];
  };
  judgments: {
    candidate_id: string;
    status: string;
    error?: string;
    duration_ms?: number;
    input_tokens?: number;
    output_tokens?: number;
    prompt?: { role: string; content: string }[];
    raw_output?: string;
    decision?: {
      groups: { ids: string[]; name: string; type: string; reason: string }[];
      separate_reason?: string;
      // 模型单独列出（只有一个编号）的实体：视为不合并。
      ignored?: string[];
    };
  }[];
  // 旧流程的执行结果（新流程看 applied.records）。
  execution?: {
    status: string;
    records: {
      id: string;
      status: string;
      name: string;
      type: string;
      reason: string;
      mention_count?: number;
      from_names?: string[];
      type_corrections?: number;
      relation_count?: number;
      entity_id?: string;
      proposal_ids?: string[];
    }[];
  };
};
export type GraphReviewChoice = { name: string; type: string };
// 二次检查里的一个实体：编号在重写图谱后保持不变。
export type GraphReviewEntity = {
  id: string;
  names: string[];
  types: string[];
  descriptions: string[];
  evidence: { chunk_id: string; text: string }[];
};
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
