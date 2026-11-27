import { authorizedFetch, type AuthUser } from "./dao/auth";
import { request, requestEmpty } from "./dao/request";
import type { Source } from "./dao/chat";
import type { FeedbackReason } from "./dao/feedback";
import type { ContextRelation } from "./dao/retrievalTypes";
import type { DocumentChunkPage } from "./dao/documentChunks";
import type {
  GraphRetrievalTrace,
  GraphScopeVersion,
} from "./dao/graphRetrievalTypes";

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

// 评测：题目、单次评测结果、历次评测列表与两次对比，字段与后端 app/evaluation 保持一致。
export type EvalItem = {
  prelude?: EvalPreludeTurn[];
  evidence_groups?: EvalScoringGroup[];
  id: string;
  question: string;
  type: string;
  answerable: boolean;
  evidence: string[];
  reference_answer: string;
  split: string;
  history?: string[];
  origin?: string;
  reviewed?: boolean;
  pair_id?: string;
  pair_role?: "original" | "paraphrase";
};
export type EvalSummary = Record<string, number | null>;
export type EvalStage = {
  recall: number | null;
  rr: number;
  rank: number | null;
};
// given：证据在不在交给回答模型的资料里（含父块扩展拼进来的相邻分片，旧记录没有）。
export type EvalEvidenceTarget = {
  chunk_id: string;
  position: number | null;
  title: string;
  quote: string;
};
export type EvalEvidenceGroup = {
  relations?: EvalRelationTarget[];
  label?: string;
  targets?: EvalEvidenceTarget[];
};
export type EvalEvidence = EvalEvidenceGroup & {
  graph_paths?: ("entity" | "global")[];
  relation_ids?: (string | null)[];
  graph_filter_reason?: string;
  filter_candidates?: {
    status: string;
    vector_rank?: number | null;
    keyword_rank?: number | null;
    rrf_rank?: number | null;
    rerank_probability?: number | null;
  }[];
  filter_stages?: string[];
  filter_reranked?: boolean;
  text: string;
  chunk_id: string | null;
  rrf_rank: number | null;
  rerank_rank: number | null;
  rerank_probability: number | null;
  source_id: string | null;
  status: string;
  given?: boolean;
  first_given?: boolean;
  // 怎么拿到的：direct 检索命中的那一片就含证据，extension 只在父块扩展拼进来的分片里（旧记录没有）。
  via?: "direct" | "extension" | "relation" | null;
};
export type EvalJudgement = {
  refused: boolean;
  faithfulness: number;
  correctness: number;
  citation: number;
  faithfulness_reason: string;
  correctness_reason: string;
  citation_reason: string;
  judge: string;
};
export type EvalSufficiency = {
  checked: boolean;
  verdict: "sufficient" | "partial" | "insufficient" | null;
  missing?: string | string[] | null;
  retried?: boolean;
  retry_query?: string | null;
  refused?: boolean;
  source_count?: number | null;
  // 完整检索流程（检索评测也做判断后才有）：每次判断的结论、判断次数、是否用了补充检索的结果。
  judgements?: {
    verdict: string;
    missing: string;
    rewrite_query: string;
    error?: string;
  }[];
  calls?: number;
  errors?: number;
  retry_used?: boolean;
};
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
export type EvalQuestion = {
  relations?: ContextRelation[];
  relation_hits?: number;
  prelude?: EvalPreludeTurn[];
  reference_answer?: string | null;
  id: string;
  question: string;
  type: string;
  answerable: boolean;
  evidence_count: number;
  stages: { pool: EvalStage; top: EvalStage; final: EvalStage };
  lost_stage: "recall" | "rerank" | "threshold" | null;
  evidence: EvalEvidence[];
  // 历史记录的真实说明需要统计每道题实际进入候选池的 chunk 数，完整评测结果才会返回这组数据。
  pool?: { p: number | null; ev: number[] }[];
  returned: number;
  max_probability: number | null;
  latency_ms: number;
  queries: string[];
  rerank_query: string;
  query_source: string;
  diagnostics?: RetrievalDiagnosticsData;
  sources?: Source[];
  answer?: string;
  cited?: string[];
  sufficiency?: EvalSufficiency;
  judgement?: EvalJudgement;
  pair_id?: string | null;
  pair_role?: "original" | "paraphrase" | null;
  // 勾选了 Agent 时：这道题 Agent 的检索日志和最后命中；compare 是一起跑时的逐题分类（只有能回答的题有）。
  agent?: EvalAgentQuestion;
  compare?: EvalCompareKey;
  // 交给回答模型的资料（含父块扩展）里的证据比例；和 Agent 比较时用它（旧记录没有，用过滤后 Recall）。
  given_recall?: number | null;
  // 列表里题目下方的补充说明（专项里用来显示「Agent 新通过」这类和上次的比较）。
  note?: string;
  // 列表里显示的序号：专项题的编号是数据库里的长 id，显示成 1、2、3（调参题的编号本身就是 q01 这种，不用）。
  seq?: number;
} & EvalFlowFields;
// Agent 检索评测（app/evaluation/agent_retrieval.py）：只看最后命中，口径和固定流程的过滤后 Recall 一致。
export type EvalMode = "fixed" | "agent";
export type EvalCompareKey = "both" | "fixed_only" | "agent_only" | "neither";
export type EvalAgentResult = {
  vector_rank?: number | null;
  keyword_rank?: number | null;
  rerank_score?: number | null;
  retrieval_recorded?: boolean;
  evidence_id: string;
  title: string | null;
  heading?: string | null;
  chunk_id: string | null;
  position?: number | null;
  parent_chunk_ids?: string[];
  relevance: number | null;
  low_relevance: boolean;
  text: string;
  hits: number[];
  main_hits?: number[];
};
export type AgentQueryExplanation = {
  purpose: string;
  basis: ("user_question" | "previous_results" | "hypothesis")[];
  references: { source_id: string; quote: string }[];
  assumptions: string[];
};
export type EvalAgentCall = {
  retrieval_diagnostics?: Omit<RetrievalDiagnosticsData, "candidates"> & {
    candidates: (RetrievalCandidate & {
      hits?: number[];
      agent_status?: string;
    })[];
  };
  retrieval_stats?: {
    relevance_filter?: string;
    min_score?: number | null;
    fallback_used?: boolean;
    fallback_min_score?: number | null;
  };
  query_explanation?: AgentQueryExplanation;
  full_text?: boolean;
  call: number;
  round: number | null;
  name: string;
  arguments: Record<string, unknown>;
  // ok / error 是执行了的调用；duplicate（和之前完全相同，没执行）、skipped（预算用完）只有说明。
  status: string;
  // 这次工具调用的耗时（旧记录没有）。
  duration_ms?: number | null;
  chunk_ids: string[];
  hits: number[];
  query?: string;
  mode?: string;
  top_k?: number;
  results?: EvalAgentResult[];
  source_id?: string;
  direction?: string;
  text?: string;
  read_hits?: number[];
  positions?: number[];
  // 这次调用新拿到的分块数（之前的调用没拿到过的）；0 表示白查了。旧记录没有，页面按 chunk_ids 现算。
  new_chunks?: number;
  note?: string;
  error?: string;
};
export type EvalAgentRound = {
  round: number | null;
  kind: string;
  reasoning: string;
  content: string;
  error?: string | null;
  duration_ms?: number | null;
};
export type EvalAgentQuestion = {
  graph_hits?: EvalGraphHits | null;
  round_logs?: EvalAgentRound[];
  // 交给模型的资料：资料池里全部资料（旧记录没有）。
  material?: EvalMaterial;
  question_sent: string;
  status: string;
  error: string | null;
  latency_ms: number;
  // 检索耗时（发起工具调用的那几轮）和写回答耗时，两者加起来是 latency_ms（旧记录没有）。
  search_ms?: number;
  answer_ms?: number;
  recall: number | null;
  // chunk_ids：证据在知识库里所属的分块（旧记录没有）。
  // positions：同一顺序的分块序号（从 0 开始，页面显示「第 N 片」）。
  evidence: (EvalEvidenceGroup & {
    text: string;
    chunk_ids?: string[];
    positions?: (number | null)[];
    found: boolean;
    where: { call: number; evidence_id: string | null }[];
    via?: "direct" | "extension" | "context" | null;
  })[];
  calls: EvalAgentCall[];
  returned: number;
  searches: number;
  empty_searches: number;
  // 一个新分块都没拿到的检索次数（旧记录没有）。
  wasted_searches?: number;
  queries: (string | null)[];
  reads: number;
  duplicates: number;
  tool_calls: number;
  rounds: number;
  stop_reason: string | null;
  forced: boolean;
  citation_retried: boolean;
  prompt_tokens: number;
  completion_tokens: number;
  cached_tokens: number;
  answer: string;
};
export type EvalParaphraseMetric = {
  original: number | null;
  paraphrase: number | null;
  delta: number | null;
};
export type EvalParaphrasePair = {
  pair_id: string;
  original: { id: string; question: string };
  paraphrase: { id: string; question: string };
  statuses: Record<
    "pool" | "top" | "final",
    "stable" | "lost" | "gained" | "both_missed"
  >;
};
export type EvalParaphraseAnalysis = {
  pair_count: number;
  question_count: number;
  original: EvalSummary;
  paraphrase: EvalSummary;
  metrics: Record<string, EvalParaphraseMetric>;
  retention: Record<"pool" | "top" | "final", number | null>;
  pairs: EvalParaphrasePair[];
};
export type EvalSweepPoint = {
  threshold: number;
  false_reject_rate: number | null;
  false_accept_rate: number | null;
  recall_final: number | null;
};
// 「交给模型的段数」扫描：段数取 1 到候选池大小时的证据召回、全部证据都命中的题数、平均实际交给模型几段、被段数截断的题数。
export type EvalMemoryVariant = {
  name: string;
  label: string;
  trigger: number;
  keep: number;
  summary: {
    correctness: number | null;
    faithfulness: number | null;
    summarized_rate: number | null;
    input_tokens_avg: number | null;
  };
  dialogues: {
    id: string;
    question: string;
    turns: number;
    answer: string;
    route: string;
    summarized: boolean;
    input_tokens: number | null;
    judgement: { correctness?: number; correctness_reason?: string };
  }[];
};
export type EvalLimitPoint = {
  return_limit: number;
  recall_final: number | null;
  complete: number;
  answerable: number;
  multi_evidence_recall: number | null;
  multi_evidence: number;
  avg_returned: number | null;
  capped: number;
  total: number;
};
export type EvalVariant = {
  name: string;
  label: string;
  suite: string;
  options: Record<string, unknown>;
  summary: EvalSummary;
  funnel: EvalFunnel;
};
export type EvalFunnel = {
  total: number;
  pool: number;
  top: number;
  final: number;
};
export type EvalHistoryMetrics = {
  answerable_questions: number;
  unanswerable_questions: number;
  evidence_total: number;
  pool_chunks: number;
  pool_hits: number;
  top_total: number;
  top_chunks: number;
  top_hits: number;
  final_remaining: number;
  final_answerable_chunks: number;
  final_hits: number;
  false_reject_questions: number;
  false_accept_questions: number;
  // 最后交给模型的资料、Agent 拿到的资料里各有几条证据，被清空的有答案题数（旧记录没有）。
  given_hits?: number | null;
  agent_hits?: number | null;
  cleared_questions?: number | null;
  // 拿到的证据里，靠父块扩展拿到的条数（旧记录没有）。
  ext_hits?: number | null;
};
export type EvalConfig = {
  split: string | null;
  // 统一配置（版本 2）的记录才有：2 = 检索方式（methods）按这组配置自己定；旧记录没有这个字段。
  version?: number;
  suites: string[];
  // 自建题集：选了哪些题集（此时 split 固定是 all）和当时的名字；旧记录的名字由后端按当前题集补上。
  suite_ids?: string[];
  suite_names?: string[];
  special?: {
    suites: { id: string; name: string }[];
    compare_memory?: boolean;
  };
  dataset_size?: number;
  rrf_k?: number;
  pool_size?: number;
  return_limit?: number;
  min_score?: number | null;
  reranked?: boolean;
  fusion?: string;
  methods?: string[];
  model_mode?: string;
  embedding_mode?: string;
  embedding_model?: string;
  rerank_model?: string;
  rerank_mode?: string;
  query_source?: string[];
  // 检索评测跑了哪些模式（旧记录没有，都是只跑固定流程）；agent 是 Agent 的运行配置。
  modes?: EvalMode[];
  agent?: {
    tool_budget: number;
    timeout: number;
    prompt_version: string;
    prompt_identity?: string;
    model: string | null;
    // Agent 单独的检索参数（旧记录没有，当时和固定流程共用）。
    rerank_min_score?: number;
    return_limit?: number;
    excellent_score?: number;
    parent_context?: boolean;
  };
  // 固定流程怎么跑的：name=full 是完整检索（改写 + 判断，旧记录没有，是规则检索词、只检索）。
  flow?: {
    name: string;
    intent_prompt: string;
    model: string;
    rewrite_cached: number;
    rewrite_fresh: number;
    sufficiency: boolean;
  };
  // 这次评测用的全部设置页参数（评测记录里比较「参数改过」用）。
  settings?: Record<string, unknown>;
  // 这次用的评测语料（标题、内容指纹；跑完后是导入情况）。旧记录也有（当时目录里的全部语料）。
  corpus?: {
    title: string;
    sha256?: string;
    status?: string;
    chunks?: number;
  }[];
};
export type EvalRunBrief = {
  note?: string;
  note_updated?: string;
  note_updated_by?: string;
  id: string;
  // memory 是以前单独的多轮对话评测（现在并入专项评测集），旧记录仍然能打开。
  kind: "retrieval" | "generation" | "memory" | "special";
  // queued：一次跑多组配置时，还没轮到的组。
  status: "queued" | "running" | "completed" | "failed" | "interrupted";
  created: string;
  finished: string | null;
  commit: string;
  config: EvalConfig;
  summary: EvalSummary | null;
  // 历史列表直接带回指标说明所需统计，展开指标时不再请求完整逐题结果。
  history_metrics?: EvalHistoryMetrics | null;
  progress: { done: number; total: number } | null;
  error: string | null;
  // 发起时单独指定、只对这次评测生效的参数（只记改了的项）；空对象或没有表示全部跟随系统设置。
  params?: EvalParams;
  // 这次评测实际生效的模型、运行参数和提示词版本（开跑时记下，不含密钥）。
  effective?: EvalEffective;
  // 一次跑多组配置时属于哪个批次、第几组、组名。
  batch?: EvalBatchRef;
};
export type EvalBatchRef = {
  id: string;
  name: string;
  index: number;
  size: number;
  label: string;
};
export type EvalRun = EvalRunBrief & {
  by_type?: Record<string, EvalSummary>;
  funnel?: EvalFunnel;
  sweep?: EvalSweepPoint[];
  limit_sweep?: EvalLimitPoint[];
  // 多轮对话评测：每组对话记忆参数的结果。
  memory?: EvalMemoryVariant[];
  variants?: EvalVariant[];
  questions?: EvalQuestion[];
  paraphrase?: EvalParaphraseAnalysis | null;
  // 专项评测：每个专项一块结果。
  special?: EvalSpecialSection[];
  // 固定流程和 Agent 一起跑时，能回答的题按两边是否命中分成四类的题数。
  comparison?: Record<EvalCompareKey, number>;
  previous_id: string | null;
};
export type EvalComparisonRow = {
  key: string;
  label: string;
  direction: "higher" | "lower";
  base: number | null;
  target: number | null;
  delta: number | null;
  change: "better" | "worse" | "same" | "unknown";
};
// settings_diff：两次评测用的系统参数不同的项（设置页改过），分数变化可能来自参数而不是代码。
export type EvalComparison = {
  base: EvalRunBrief;
  target: EvalRunBrief;
  metrics: EvalComparisonRow[];
  settings_diff?: { key: string; base: unknown; target: unknown }[];
};
export type EvalSuite = { key: string; label: string; variants: string[] };
export type EvalDataset = {
  items: EvalItem[];
  types: string[];
  corpus: string[];
  reviewed_count?: number;
  pending_count?: number;
};

export function getEvalDataset() {
  return request<EvalDataset>("/eval/dataset");
}

// 手动写入一道题；服务端负责生成编号、校验证据并标记为已人工录入。
export function addEvalDatasetItem(
  payload: Omit<EvalItem, "id" | "origin" | "reviewed">,
) {
  return request<EvalItem>("/eval/dataset/items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// 同义改写一次提交两个问法；服务端落盘为两条独立题目，并返回共享的题对编号。
export function addEvalDatasetPair(payload: {
  original_question: string;
  paraphrase_question: string;
  answerable: boolean;
  evidence: string[];
  evidence_groups?: EvalScoringGroup[];
  reference_answer: string;
  split: string;
}) {
  return request<{ pair_id: string; items: EvalItem[] }>(
    "/eval/dataset/pairs",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

// 审核通过一道题；服务端持久化状态，之后它才会进入实际评测范围。
export function reviewEvalDatasetItem(itemId: string) {
  return request<EvalItem>(
    `/eval/dataset/items/${encodeURIComponent(itemId)}/review`,
    {
      method: "POST",
    },
  );
}

// 请求大模型起草评测题；返回的题目会被服务端标记为待人工审核。
export function generateEvalDatasetItems(payload: {
  count: number;
  split: string;
  type?: string | null;
}) {
  return request<{ items: EvalItem[] }>("/eval/dataset/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function listEvalRuns() {
  return request<{
    runs: EvalRunBrief[];
    running: string | null;
    suites: EvalSuite[];
  }>("/eval/runs");
}

export function getEvalRun(runId: string) {
  return request<EvalRun>(`/eval/runs/${encodeURIComponent(runId)}`);
}

export function saveEvalRunNote(runId: string, note: string) {
  return request<{
    id: string;
    note: string;
    note_updated: string;
    note_updated_by: string;
  }>(`/eval/runs/${encodeURIComponent(runId)}/note`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note }),
  });
}

// 删除单条已经完成或失败的评测记录，服务端会拒绝删除正在运行的记录。
export function deleteEvalRun(runId: string) {
  return request<{ id: string; deleted: boolean }>(
    `/eval/runs/${encodeURIComponent(runId)}`,
    {
      method: "DELETE",
    },
  );
}

export function compareEvalRuns(base: string, target: string) {
  return request<EvalComparison>(
    `/eval/compare?base=${encodeURIComponent(base)}&target=${encodeURIComponent(target)}`,
  );
}

// 在界面上发起一次评测：调参评测按 split 选开发集或留出集；专项评测按 suite_ids 选专项。
// corpusIds：用评测语料库里的哪几份语料；不传（或空）就是全部。
export function startEvalRun(
  kind: "retrieval" | "generation",
  split: string,
  suites: string[],
  modes: EvalMode[] = ["fixed"],
  corpusIds: string[] = [],
  params: EvalParams = {},
) {
  return request<{ id: string; status: string }>("/eval/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      split,
      suites,
      modes,
      corpus_ids: corpusIds,
      params,
    }),
  });
}

// 评测运行参数：发起评测时可以单独指定的模型、运行参数和提示词版本，只对那一次评测生效（app/evaluation/params.py）。
// 分三组：common 两种模式都用，fixed 只有固定流程用，agent 只有 Agent 用。
export type EvalParamGroup = "common" | "fixed" | "agent";
export type EvalModelChoice = { provider: string; model?: string };
export type EvalParams = {
  llm?: EvalModelChoice;
  judge?: EvalModelChoice;
  settings?: Record<string, RuntimeSettingValue>;
  prompts?: Record<string, number>;
};
export type EvalEffective = {
  llm?: { provider: string; model: string; base_url?: string };
  judge?: { provider: string; model: string };
  settings?: Record<string, RuntimeSettingValue>;
  prompts?: Record<string, string>;
};
export type EvalParamOptions = {
  groups: { key: EvalParamGroup; label: string }[];
  settings: (RuntimeSettingItem & { eval: EvalParamGroup })[];
  llm: {
    enabled: boolean;
    current: { provider: string; model: string };
    profiles: {
      provider: string;
      model: string;
      base_url: string;
      is_active: boolean;
    }[];
  };
  prompts: {
    id: string;
    label: string;
    eval: EvalParamGroup;
    active_version: number;
    active_label: string;
    versions: { version: number; label: string; note: string }[];
  }[];
};

// 一次评测跑多组配置（app/evaluation/batch.py）：每组就是一份完整的发起表单，按顺序各跑一遍，放进同一份批次报告。
export type EvalLaunchBody = {
  version?: 1 | 2;
  mode?: EvalMode;
  methods?: ("dense" | "keyword" | "graph")[];
  kind: "retrieval" | "generation" | "special";
  split?: string;
  suites?: string[];
  suite_ids?: string[];
  compare_memory?: boolean;
  modes: EvalMode[];
  corpus_ids: string[];
  params: EvalParams;
  label?: string;
};
// 批次报告：各组的状态和改了哪些参数、各组配置不同的项，以及每组的完整结果（还没跑完的组是 null）。
// 前端用单次评测同一套报告组件，一组配置的一个模式一列。
export type EvalBatchReport = {
  id: string;
  name: string;
  created: string;
  arms: {
    id: string;
    label: string;
    status: EvalRunBrief["status"];
    progress: { done: number; total: number } | null;
    error: string | null;
    params: EvalParams;
    kind?: EvalRunBrief["kind"];
    modes?: EvalMode[];
    methods?: string[];
    effective?: EvalEffective;
    attempts?: { status: string; error?: string; finished?: string }[];
  }[];
  config_diff: { key: string; values: (RuntimeSettingValue | null)[] }[];
  runs: (EvalRun | null)[];
};

export function startEvalBatch(name: string, configs: EvalLaunchBody[]) {
  return request<{ id: string; runs: string[] }>("/eval/batches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, configs }),
  });
}

// 按某条记录保存的配置重新跑一次，返回新记录的编号。
export function rerunEvalRun(runId: string) {
  return request<{ id: string; status: string }>(
    `/eval/runs/${encodeURIComponent(runId)}/rerun`,
    { method: "POST" },
  );
}

// 按某个批次报告保存的配置整批重新跑一次，返回新批次的编号和其中的记录编号。
export function rerunEvalBatch(batchId: string) {
  return request<{ id: string; runs: string[] }>(
    `/eval/batches/${encodeURIComponent(batchId)}/rerun`,
    { method: "POST" },
  );
}

export function getEvalBatch(batchId: string) {
  return request<EvalBatchReport>(
    `/eval/batches/${encodeURIComponent(batchId)}`,
  );
}

export function getEvalParamOptions() {
  return request<EvalParamOptions>("/eval/params");
}

export function startSpecialRun(
  suiteIds: string[],
  compareMemory = false,
  modes: EvalMode[] = ["fixed"],
  corpusIds: string[] = [],
  params: EvalParams = {},
) {
  return request<{ id: string; status: string }>("/eval/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: "special",
      suite_ids: suiteIds,
      compare_memory: compareMemory,
      modes,
      corpus_ids: corpusIds,
      params,
    }),
  });
}

// ---- 评测语料库 ----
// status：imported 已导入评测账号（chunks 个分片）；stale 内容改过、下次评测重新导入；not_imported 还没导入（下次评测开跑时导入）；
// importing 正在导入。import_error 是上次点「导入」失败的原因。
export type EvalCorpusStatus =
  | "imported"
  | "stale"
  | "not_imported"
  | "importing";
export type EvalCorpusEntry = {
  graph_ready?: boolean;
  id: string;
  title: string;
  filename: string;
  sha256: string;
  char_count: number;
  created_by: string;
  created: string;
  missing: boolean;
  status: EvalCorpusStatus;
  chunks: number | null;
  import_error?: string | null;
};
export type EvalCorpusUpload = {
  added: { id: string; title: string; filename: string; char_count: number }[];
  rejected: { filename: string; reason: string }[];
};

export function listEvalCorpus() {
  return request<{
    items: EvalCorpusEntry[];
    suffixes: string[];
    max_bytes: number;
  }>("/eval/corpus");
}

export function getEvalCorpus(entryId: string) {
  return request<{
    id: string;
    title: string;
    filename: string;
    content: string;
  }>(`/eval/corpus/${encodeURIComponent(entryId)}`);
}

export function uploadEvalCorpus(files: File[]) {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  return request<EvalCorpusUpload>("/eval/corpus", {
    method: "POST",
    body: form,
  });
}

// 语料在评测账号里的分片，格式和知识库文档的分块一样；stale 表示语料内容改过，这些是旧内容的分片。
export function getEvalCorpusChunks(entryId: string, page: number) {
  return request<DocumentChunkPage & { stale: boolean }>(
    `/eval/corpus/${encodeURIComponent(entryId)}/chunks?page=${page}&page_size=10`,
  );
}

export function importEvalCorpus(entryId: string) {
  return request<{ id: string; status: string }>(
    `/eval/corpus/${encodeURIComponent(entryId)}/import`,
    { method: "POST" },
  );
}

export function deleteEvalCorpus(entryId: string) {
  return requestEmpty(`/eval/corpus/${encodeURIComponent(entryId)}`, {
    method: "DELETE",
  });
}

// ---- 专项评测集 ----
// 评测方式：retrieval 只检索，answer 完整回答再评审，dialogue 按顺序问完一段对话。
export type EvalSuiteMethod = "retrieval" | "answer" | "dialogue";
// 检索、回答方式用哪几路检索：混合（默认）、只用向量、只用关键词。
export type EvalSuiteSearchMode = "hybrid" | "dense" | "keyword";
export type EvalSuiteRunEntry = {
  id: string;
  status: "running" | "completed" | "failed" | "interrupted";
  created: string;
  finished: string | null;
  summary: {
    name: string;
    method: EvalSuiteMethod;
    count: number;
    passed: number;
  } | null;
};
export type EvalSuiteBrief = {
  id: string;
  name: string;
  description: string;
  method: EvalSuiteMethod;
  method_label: string;
  search_mode: EvalSuiteSearchMode;
  search_mode_label: string;
  created_by: string;
  created: string;
  updated: string;
  item_count: number;
  latest: EvalSuiteRunEntry | null;
};
export type EvalRelationTarget = {
  relation_id: string;
  build_id: string;
  source: string;
  target: string;
  category: string;
  description: string;
  evidence: string;
};
export type EvalScoringTarget = {
  title: string;
  position: number;
  fingerprint: string;
  quote: string;
  relations?: EvalRelationTarget[];
};
export type EvalScoringGroup = {
  label: string;
  targets: EvalScoringTarget[];
  relations?: EvalRelationTarget[];
};
export function listEvalTargetChunks() {
  return request<{ items: EvalScoringTarget[] }>("/eval/target-chunks");
}
export type EvalSuiteItem = {
  enabled?: boolean;
  answerable?: boolean;
  prelude?: EvalPreludeTurn[];
  evidence_groups?: EvalScoringGroup[];
  id: string;
  question: string;
  evidence?: string[];
  reference_answer?: string;
  turns?: string[];
  type?: string;
  created_by: string;
  created: string;
  updated: string;
};
export type EvalSuiteFull = EvalSuiteBrief & {
  items: EvalSuiteItem[];
  runs: EvalSuiteRunEntry[];
};
export type EvalSuiteItemInput = {
  version?: 1 | 2;
  answerable?: boolean;
  prelude?: EvalPreludeTurn[];
  evidence_groups?: EvalScoringGroup[];
  question: string;
  evidence?: string[];
  reference_answer?: string | null;
  turns?: string[];
  type?: string | null;
};
// 一道专项题的结果。检索 / 回答：每条证据在向量、关键词检索里排第几、最后有没有返回；多轮对话：最后一问的回答和评审。
export type EvalSpecialQuestion = {
  id: string;
  question: string;
  // 题目类型（可选，专项里自己起的名字）。
  type?: string | null;
  passed: boolean;
  previous_passed?: boolean | null;
  reference_answer?: string | null;
  evidence?: (EvalEvidenceGroup & {
    text: string;
    dense_rank: number | null;
    keyword_rank: number | null;
    rerank_rank: number | null;
    status: string | null;
  })[];
  found?: boolean;
  lost_stage?: "recall" | "rerank" | "threshold" | null;
  returned?: number;
  answer?: string;
  judgement?: Partial<EvalJudgement>;
  turns?: string[];
  summarized?: boolean;
  input_tokens?: number | null;
  // 检索方式的专项勾了 Agent 时：两边各自是否通过、上次是否通过、对比分类、Agent 的检索日志，
  // 以及固定流程逐题对比要用的召回、证据去向、来源、检索词和耗时。
  evidence_count?: number;
  fixed_passed?: boolean;
  agent_passed?: boolean;
  previous_agent_passed?: boolean | null;
  compare?: EvalCompareKey;
  agent?: EvalAgentQuestion;
  recall_final?: number;
  given_recall?: number | null;
  fixed_evidence?: (EvalEvidenceGroup & {
    filter_stages?: string[];
    filter_reranked?: boolean;
    text: string;
    chunk_id: string | null;
    source_id: string | null;
    status: string | null;
    given?: boolean;
    first_given?: boolean;
    via?: "direct" | "extension" | "relation" | null;
    rrf_rank?: number | null;
    rerank_rank?: number | null;
    rerank_probability?: number | null;
  })[];
  sources?: (Source & {
    chunk_id?: string | null;
    position?: number | null;
    parent_chunk_ids?: string[];
  })[];
  queries?: string[];
  rerank_query?: string;
  latency_ms?: number;
  sufficiency?: EvalSufficiency | null;
} & EvalFlowFields;
export type EvalSpecialSection = {
  suite_id: string;
  name: string;
  description: string;
  method: EvalSuiteMethod;
  method_label: string;
  search_mode?: EvalSuiteSearchMode;
  search_mode_label?: string;
  count: number;
  passed: number;
  evidence_total?: number;
  dense_found?: number;
  keyword_found?: number;
  questions: EvalSpecialQuestion[];
  variants?: {
    name: string;
    label: string;
    passed: number;
    correctness: number | null;
    summarized_rate: number | null;
    input_tokens_avg: number | null;
  }[];
  previous?: { id: string; created: string; passed: number; count: number };
  // 勾了 Agent 时：跑了哪些模式、Agent 通过数、Agent 的上一次、Agent 运行配置。
  modes?: EvalMode[];
  agent_passed?: number;
  previous_agent?: {
    id: string;
    created: string;
    passed: number | null;
    count: number;
  };
  agent?: {
    tool_budget: number;
    timeout: number;
    prompt_version: string;
    model: string | null;
  };
  // 按题目类型的通过数（没有题标类型时没有）。
  by_type?:
    | {
        type: string;
        count: number;
        passed: number;
        fixed_passed?: number;
        agent_passed?: number;
        evidence_total?: number;
        fixed_hits?: number;
        agent_hits?: number;
        fixed_score?: number;
        agent_score?: number;
      }[]
    | null;
  // 两边的平均得分和分档计数（规则见 app/evaluation/score.py，旧记录没有）。
  fixed_score?: number | null;
  agent_score?: number | null;
  // 前端补上的：这次评测的配置（检索参数、改写缓存），给模式卡片显示。
  run_config?: EvalConfig;
};

export function listEvalSuites() {
  return request<{
    items: EvalSuiteBrief[];
    methods: Record<EvalSuiteMethod, string>;
  }>("/eval/suites");
}

export function getEvalSuite(suiteId: string) {
  return request<EvalSuiteFull>(`/eval/suites/${encodeURIComponent(suiteId)}`);
}

export function createEvalSuite(payload: {
  name: string;
  description?: string;
  method: EvalSuiteMethod;
  search_mode?: EvalSuiteSearchMode;
}) {
  return request<EvalSuiteFull>("/eval/suites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateEvalSuite(
  suiteId: string,
  payload: {
    name: string;
    description?: string;
    method: EvalSuiteMethod;
    search_mode?: EvalSuiteSearchMode;
  },
) {
  return request<EvalSuiteFull>(`/eval/suites/${encodeURIComponent(suiteId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteEvalSuite(suiteId: string) {
  return request<{ id: string; deleted: boolean }>(
    `/eval/suites/${encodeURIComponent(suiteId)}`,
    { method: "DELETE" },
  );
}

export function addEvalSuiteItem(suiteId: string, payload: EvalSuiteItemInput) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export function updateEvalSuiteItem(
  suiteId: string,
  itemId: string,
  payload: EvalSuiteItemInput,
) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export function setEvalSuiteItemEnabled(
  suiteId: string,
  itemId: string,
  enabled: boolean,
) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items/${encodeURIComponent(itemId)}/enabled`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    },
  );
}

export function deleteEvalSuiteItem(suiteId: string, itemId: string) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" },
  );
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

// ---- 线上回归集 ----
// 管理员自建的评测集，题目多数从知识巡检加入，按提问人的权限在线上知识库里跑。
export type EvalSetExpect = "answer" | "refuse";
export type EvalSetKind = "retrieval" | "generation";
export type EvalSetRunSummary = {
  total?: number;
  done?: number;
  passed?: number;
  failed?: number;
  pass_rate?: number | null;
  by_expect?: Partial<Record<EvalSetExpect, { total: number; passed: number }>>;
  previous?: { id: string; started: string } | null;
  changes?: Partial<Record<"fixed" | "regressed" | "new", number>>;
};
export type EvalSetLatest = {
  id: string;
  status: string;
  summary: EvalSetRunSummary;
  started: string;
  finished: string | null;
};
export type EvalSetBrief = {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  created: string;
  updated: string;
  item_count: number;
  latest: Partial<Record<EvalSetKind, EvalSetLatest>>;
};
export type EvalSetDocument = {
  doc_key: string;
  title: string;
  score?: number | null;
};
export type EvalSetItem = {
  id: string;
  set_id: string;
  question: string;
  asker: string;
  expect: EvalSetExpect;
  expect_label: string;
  documents: EvalSetDocument[];
  reference_answer: string | null;
  note: string | null;
  issue_id: string | null;
  created_by: string;
  created: string;
};
export type EvalSetRun = {
  id: string;
  set_id: string;
  kind: EvalSetKind;
  kind_label: string;
  status: "running" | "completed" | "failed" | "interrupted";
  triggered_by: string | null;
  summary: EvalSetRunSummary;
  error: string | null;
  started: string;
  finished: string | null;
};
export type EvalSetResult = {
  item_id: string;
  question: string;
  asker: string;
  expect: EvalSetExpect;
  passed: boolean;
  reason: string;
  top_score?: number | null;
  documents?: EvalSetDocument[];
  route?: string;
  refused?: boolean;
  answer?: string;
  judge?: { correctness?: number; correctness_reason?: string } | null;
  change?: "fixed" | "regressed" | "new";
  error?: boolean;
};
export type EvalSetRunFull = EvalSetRun & { results: EvalSetResult[] };
export type EvalSetFull = EvalSetBrief & {
  items: EvalSetItem[];
  runs: EvalSetRun[];
};
export type EvalSetItemInput = {
  question: string;
  asker: string;
  expect: EvalSetExpect;
  documents?: string[];
  reference_answer?: string | null;
  note?: string | null;
  issue_id?: string | null;
};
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

export function listEvalSets() {
  return request<{ items: EvalSetBrief[] }>("/eval/sets");
}

export function createEvalSet(name: string, description?: string) {
  return request<EvalSetFull>("/eval/sets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description }),
  });
}

export function getEvalSet(setId: string) {
  return request<EvalSetFull>(`/eval/sets/${encodeURIComponent(setId)}`);
}

export function updateEvalSet(
  setId: string,
  payload: { name?: string; description?: string },
) {
  return request<EvalSetFull>(`/eval/sets/${encodeURIComponent(setId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteEvalSet(setId: string) {
  return requestEmpty(`/eval/sets/${encodeURIComponent(setId)}`, {
    method: "DELETE",
  });
}

export function addEvalSetItems(setId: string, items: EvalSetItemInput[]) {
  return request<{ items: EvalSetItem[] }>(
    `/eval/sets/${encodeURIComponent(setId)}/items`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    },
  );
}

export function updateEvalSetItem(
  setId: string,
  itemId: string,
  item: EvalSetItemInput,
) {
  return request<EvalSetItem>(
    `/eval/sets/${encodeURIComponent(setId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    },
  );
}

// 编辑题目时可选的期望文档（所有文档的当前版本）。
export function listEvalDocuments() {
  return request<{
    documents: { doc_key: string; title: string; owner: string }[];
  }>("/eval/documents");
}

export function deleteEvalSetItem(setId: string, itemId: string) {
  return requestEmpty(
    `/eval/sets/${encodeURIComponent(setId)}/items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" },
  );
}

export function startEvalSetRun(setId: string, kind: EvalSetKind) {
  return request<{ id: string; status: string }>(
    `/eval/sets/${encodeURIComponent(setId)}/runs`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    },
  );
}

export function getEvalSetRun(setId: string, runId: string) {
  return request<EvalSetRunFull>(
    `/eval/sets/${encodeURIComponent(setId)}/runs/${encodeURIComponent(runId)}`,
  );
}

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
export type RuntimeSettingValue = boolean | number | string;
export type RuntimeSettingItem = {
  key: string;
  group: string;
  type: "float" | "int" | "bool" | "choice";
  default: RuntimeSettingValue;
  value: RuntimeSettingValue;
  source: "settings" | "default";
  advanced: boolean;
  min?: number;
  max?: number;
  choices?: string[];
  // 生效条件（app/runtime_config.py 的 REQUIRES）：都满足才起作用，否则设置页整项置灰并写原因。
  requires?: { key: string; equals: RuntimeSettingValue }[];
  // 放在哪张卡片里（RuntimeSettingsView.cards 的键）。
  card?: string;
};
export type RuntimeSettingChange = {
  key: string;
  before: RuntimeSettingValue;
  after: RuntimeSettingValue;
};
export type RuntimeSettingsView = {
  items: RuntimeSettingItem[];
  groups: Record<string, string>;
  pages?: Record<string, "rag" | "system">;
  // 卡片：几项合在一起显示，keys 是卡片里的顺序。
  cards?: Record<string, { title: string; keys: string[] }>;
  history: { at: string; by: string; changes: RuntimeSettingChange[] }[];
  cache_seconds: number;
  changed?: RuntimeSettingChange[];
};

export function getRuntimeSettings() {
  return request<RuntimeSettingsView>("/settings/runtime");
}

// changes 里值为 null 表示恢复默认（回到 .env 或代码默认值）。
export function saveRuntimeSettings(
  changes: Record<string, RuntimeSettingValue | null>,
) {
  return request<RuntimeSettingsView>("/settings/runtime", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ changes }),
  });
}

// ---- 业务数据 ----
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

// 证据原文所在的分片（评测语料当前的分片里现查）。match 是证据在正文里的起止位置；
// cut 是正文里开始没参与向量计算的位置（本地向量模型才有），null 表示没被截断或拿不到。
export type EvalEvidenceChunk = {
  chunk_id: string | null;
  title: string;
  position: number;
  heading: string | null;
  content: string;
  prefix: string | null;
  match: [number, number];
  chars: number;
  token_count: number | null;
  max_tokens?: number;
  truncated: boolean | null;
  cut: number | null;
};
export type EvalEvidenceLookup = {
  imported: boolean;
  cuts_available: boolean;
  items: { text: string; chunks: EvalEvidenceChunk[] }[];
};

export function locateEvalEvidence(texts: string[]) {
  return request<EvalEvidenceLookup>("/eval/evidence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });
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

export type EvalChunkOriginal = {
  chunk_id: string;
  position: number;
  title: string | null;
  heading: string | null;
  content: string;
};
export function getEvalChunkOriginal(chunkId: string) {
  return request<EvalChunkOriginal>(
    `/eval/chunks/${encodeURIComponent(chunkId)}`,
  );
}

export type EvalPreludeTurn = {
  question: string;
  answer: string;
  confirmed: boolean;
};
export function generateEvalPrelude(
  question: string,
  prelude: EvalPreludeTurn[],
  corpusIds: string[],
) {
  return request<{ answer: string; sources: Source[] }>(
    "/eval/prelude/answer",
    {
      method: "POST",
      body: JSON.stringify({ question, prelude, corpus_ids: corpusIds }),
    },
  );
}

export function retryEvalArm(batchId: string, runId: string) {
  return request<{ id: string; run_id: string }>(
    `/eval/batches/${batchId}/arms/${runId}/retry`,
    { method: "POST" },
  );
}

export function saveEvalDatasetPrelude(
  itemId: string,
  prelude: EvalPreludeTurn[],
) {
  return request<EvalItem>(
    `/eval/dataset/items/${encodeURIComponent(itemId)}/prelude`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prelude }),
    },
  );
}

export type EvalDocumentReference = EvalCorpusEntry & {
  document_id?: string;
  owner?: string;
  version?: number;
  graph_ready?: boolean;
};
export function listEvalDocumentCandidates() {
  return request<{ items: EvalDocumentReference[] }>(
    "/eval/document-candidates",
  );
}
export function saveEvalDocumentReferences(documentIds: string[]) {
  return request<{ saved: boolean }>("/eval/document-references", {
    method: "PUT",
    body: JSON.stringify({ document_ids: documentIds }),
  });
}

export type EvalConfigTemplate = {
  suite_names?: string[];
  corpus_names?: string[];
  issues?: string[];
  id: string;
  name: string;
  config: EvalLaunchBody & {
    mode: EvalMode;
    methods: ("dense" | "keyword" | "graph")[];
  };
  created_by: string;
  created: string;
  updated: string;
};
export function listEvalConfigTemplates() {
  return request<{ items: EvalConfigTemplate[] }>("/eval/config-templates");
}
export function saveEvalConfigTemplate(
  name: string,
  config: EvalLaunchBody,
  id?: string,
) {
  return request<{ id: string }>(
    `/eval/config-templates${id ? `/${encodeURIComponent(id)}` : ""}`,
    { method: id ? "PUT" : "POST", body: JSON.stringify({ name, config }) },
  );
}
export function deleteEvalConfigTemplate(id: string) {
  return requestEmpty(`/eval/config-templates/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
