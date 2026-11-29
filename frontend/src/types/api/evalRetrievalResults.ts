import type { Source } from "./chat";
import type { EvalEvidence } from "./evalEvidence";
import type {
  ContextRelation,
  RetrievalDiagnosticsData,
} from "./retrievalTypes";

// 固定流程的改写（app/evaluation/flow.py）：classifier 是谁改写的（llm 大模型 / small_model 小模型只分类 / rule、fallback 规则），
// cached 表示用了改写缓存，duration_ms 是改写耗时（用缓存时是当时实际花的时间）。
// fallback_reason：没用上大模型改写的原因（调用失败、格式不对、命中规则等），旧记录没有。
export type EvalRewrite = {
  classifier: string;
  route?: string | null;
  intent?: string | null;
  cached?: boolean;
  duration_ms?: number;
  fallback_reason?: string | null;
};
// 补充检索：返回几段、是否被采用、补充检索的资料命中率和来源。
export type EvalRetry = {
  relations?: ContextRelation[];
  relation_hits?: number;
  diagnostics?: RetrievalDiagnosticsData;
  queries?: string[];
  query_routes?: EvalQueryRoute[];
  evidence?: EvalEvidence[];
  latency_ms?: number | null;
  recall_ms?: number | null;
  rerank_ms?: number | null;
  returned: number;
  used: boolean;
  given_recall: number | null;
  found?: number[];
  sources?: (Source & {
    chunk_id?: string | null;
    position?: number | null;
    parent_chunk_ids?: string[];
  })[];
};
// 和完整检索流程有关的逐题字段，调参评测和专项评测共用。
// 固定流程每一路检索词各自召回的情况：召回几段、留到最后几段、含哪几条证据（从 0 开始）、证据在向量 / 关键词排名表里最好排第几。
export type EvalQueryRoute = {
  query: string;
  recalled: number;
  kept: number;
  kept_ids?: string[];
  evidence: number[];
  best: { evidence: number; dense?: number; keyword?: number }[];
};
// 交给模型的资料：几段、多少字、约多少 token（只算资料正文，旧记录没有）。
export type EvalMaterial = {
  count: number;
  chars: number;
  tokens: number;
  items?: { chunk_id: string | null; chars: number; tokens: number }[];
};
export type EvalGraphHits = {
  entity_only: number;
  global_only: number;
  both: number;
};
export type EvalFlowFields = {
  graph_hits?: EvalGraphHits | null;
  material?: EvalMaterial | null;
  query_routes?: EvalQueryRoute[] | null;
  given_hits?: number | null;
  ext_hits?: number | null;
  first_given_recall?: number | null;
  rewrite?: EvalRewrite | null;
  retry?: EvalRetry | null;
  cleared?: boolean | null;
  flow_latency_ms?: number | null;
};
