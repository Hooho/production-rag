import type {
  GraphScopeVersion,
  GraphRetrievalTrace,
} from "./graphRetrievalTypes";

// 放进回答上下文的图谱关系（G 编号），后端 app/tools/search.py 的 select_relations。
// 检索诊断里的 context_relations.items 也是这个结构，多了 status（放入 / 额度不够 / 没放）和 context_id。
export type ContextRelation = {
  id?: string | null;
  context_id?: string | null;
  status?: "context" | "beyond_budget" | "off";
  relation_id: string;
  text: string;
  source: string;
  target: string;
  category: string;
  description?: string | null;
  evidence?: string | null;
  chunk_id?: string | null;
  document_id?: string | null;
  title?: string | null;
  version?: number | null;
  rerank_score?: number | null;
  rerank_rank?: number | null;
  tokens?: number | null;
  injection?: unknown[];
};

export type RetrievalContribution = {
  query: string;
  method: string;
  rank: number;
  raw_score: number;
  rrf: number;
};
export type RetrievalListHit = {
  rank: number;
  chunk_id: string;
  title: string;
  raw_score: number;
  rrf: number;
  // 图检索的排名表：这一片是通过哪几条关系找到的。
  relation_ids?: string[];
};
export type RetrievalList = {
  query: string;
  method: string;
  hits: RetrievalListHit[];
  // 新记录只有 unified；历史记录保留 entity / relation 两张表。
  table?: "entity" | "relation" | "unified";
};
export type RetrievalCandidate = {
  chunk_id: string;
  chunk_key?: string | null;
  title: string;
  version?: number | null;
  page_start?: number | null;
  heading?: string | null;
  preview: string;
  status:
    | "returned"
    | "beyond_limit"
    | "beyond_budget"
    | "filtered_low_score"
    | "in_pool"
    | "not_in_pool";
  source_id: string | null;
  source_tokens?: number | null;
  graph_budget_guaranteed?: boolean;
  // 并入了前面某个父块：内容已经在那条来源里，不单独成源，也不占返回名额。旧记录没有。
  merged?: boolean;
  retrieval_methods: string[];
  contributions: RetrievalContribution[];
  rrf_score: number;
  rrf_rank: number;
  rerank_logit: number | null;
  rerank_probability: number | null;
  rerank_rank: number | null;
  graph_relation_ids?: string[];
  // 旧记录：靠图检索名额（不是 RRF 名次）进入重排的。
  graph_quota?: boolean;
  // 怎么进的重排：rrf = 按 RRF 名次；graph = 只被图找到，按图检索的名次（graph_only_rank）进的。旧记录没有。
  pool_via?: "rrf" | "graph" | null;
  graph_only_rank?: number | null;
};
export type RetrievalDiagnosticsData = {
  config: {
    methods?: string[];
    rrf_k: number;
    // 融合方式：sum = 各路贡献全累加；best = 同一路只取名次最好的那次。旧记录没有。
    fusion?: string;
    rerank_candidates: number;
    // 旧记录：图检索名额。
    graph_rerank_quota?: number;
    // 只被图找到的分片进重排的上限和实际进了几个；旧记录没有。
    graph_pool_size?: number;
    graph_pool_count?: number;
    source_allocation_policy?: "relations_first_v1";
    source_direct_tokens?: number | null;
    source_expansion_tokens?: number | null;
    source_graph_budget_ratio?: number;
    source_graph_budget_reserved?: number;
    source_graph_budget_used?: number;
    source_graph_budget_count?: number;
    // 图保底里放进上下文的图谱关系：条数、token、额度不够没放的条数；旧记录没有。
    source_graph_relation_count?: number;
    source_graph_relation_tokens?: number;
    source_graph_relation_skipped?: number;
    source_selection_mode?: "count" | "tokens";
    source_token_budget?: number | null;
    source_tokens_used?: number | null;
    source_child_tokens?: number | null;
    source_tokens_estimated?: boolean;
    source_budget_skipped?: number;
    source_expansion_skipped?: number;
    return_limit: number;
    reranked: boolean;
    min_score: number | null;
    rerank_query: string;
    rerank_model: string;
    rerank_error?: string | null;
  };
  lists: RetrievalList[];
  candidates: RetrievalCandidate[];
  // 这次检索的权限范围：可检索的文档（当前版本）按自己上传 / 共享给我 / 公开计数；旧记录没有。
  scope?: RetrievalScope;
  // 图检索每一步的明细；没打开图检索、旧记录没有。
  graph?: GraphRetrievalTrace;
  // 图检索留下的关系和去向（放进上下文 / 额度不够没放）；reason 是一条都没放时的原因。没打开图检索、旧记录没有。
  context_relations?: { reason: string | null; items: ContextRelation[] };
  // 每一步、每一路的耗时（毫秒）；旧记录没有。
  timings?: {
    scope_ms?: number;
    dense_ms?: number;
    keyword_ms?: number;
    graph_ms?: number | null;
    recall_ms?: number;
    rerank_ms?: number;
  };
};
export type RetrievalScope = {
  total: number;
  own: number;
  shared: number;
  public: number;
  groups: string[];
  documents: Array<{
    document_id: string;
    title: string;
    version: number;
    source: "own" | "shared" | "public";
    owner: string;
    groups: string[];
  }>;
  // 图检索范围：可检索文档里有生效图谱的版本；没打开图检索时没有。
  graph_versions?: GraphScopeVersion[];
};
