// 图检索范围里的一个图谱版本：文档（当前版本）和它生效的图谱版本。
export type GraphScopeVersion = {
  version_id: string;
  document_id: string;
  number: number;
  title: string;
  document_version?: number | null;
};
// 图检索找到的一条关系（起点、终点用抽取时的原名，*_entity 是归到的实体）。
export type GraphRetrievalRelation = {
  vector_rank?: number;
  keyword_rank?: number;
  vector_score?: number;
  keyword_score?: number;
  recall_fusion_score?: number;
  recall_fusion_rank?: number;
  fusion_rank?: number;
  fusion_score?: number;
  sort_score?: number;
  in_pool?: boolean;
  selection?: string;
  origins?: string[];
  guaranteed_by?: string[];
  rerank_rank?: number | null;
  group_key?: string[];
  group_round?: number;
  selection_rank?: number;
  rerank_score?: number;
  relation_id: string;
  source: string;
  source_entity_id: string;
  source_entity: string | null;
  source_type: string | null;
  target: string;
  target_entity_id: string;
  target_entity: string | null;
  target_type: string | null;
  category: string;
  description: string | null;
  evidence: string | null;
  chunk_id: string;
  document_id: string;
  title: string | null;
  version_id: string;
  version_number: number | null;
  score: number | null;
  kept: boolean;
  reason: string | null;
};
export type GraphRetrievalTable = {
  delivery_status?: "returned" | "filtered";
  delivery_reason?: string | null;
  chunk_id: string;
  score: number;
  relation_ids: string[];
  rank: number;
  kept?: boolean;
  reason?: string | null;
  title?: string;
  text?: string;
  version?: number | null;
  heading?: string | null;
};
export type GraphRetrievalTrace = {
  relation_grouping?: {
    enabled: boolean;
    applied: boolean;
    groups: number;
    eligible: number;
    selected_groups: number;
    selected: number;
  };
  pipeline?: string;
  relation_candidates?: GraphRetrievalRelation[];
  candidate_chunks?: Pick<
    GraphRetrievalTable,
    "chunk_id" | "title" | "text" | "heading" | "version"
  >[];
  relation_candidate_counts?: { total: number; in_pool: number; kept: number };
  relation_rerank_error?: string | null;
  status: "ok" | "skipped" | "failed";
  reason: string | null;
  scope: GraphScopeVersion[];
  keywords: {
    source: "agent" | "model" | "fallback";
    entities: string[];
    themes: string[];
    reason?: string;
    error?: string;
    fallback?: boolean;
    prompt?: { role: string; content: string }[];
    raw_output?: string;
    // 这次图检索用的问题：实体的关系按它打分（关系相似度 = 问题 × 关系），页面要显示出来。
    // 关键词是 Agent 直接给的、没有模型提的时候，这个问题同样要记。
    question?: string;
    question_source?: string | null;
    input_tokens?: number | null;
    output_tokens?: number | null;
    prompt_tag?: string;
    model?: string | null;
    duration_ms?: number;
  } | null;
  name_score_query?: string;
  name_matches: {
    keyword: string;
    name: string;
    entity_id: string;
    entity_name: string | null;
    entity_type: string | null;
    version_id: string;
    document_id: string;
    title: string | null;
    version_number: number | null;
    score: number;
    baseline?: boolean;
    gap?: number | null;
    keyword_score?: number | null;
    // exact 字面相同 / contains 互相包含 / vector 名字向量（旧记录没有这一项，当作 vector）
    match?: "exact" | "contains" | "vector";
    // 算名字向量用的那段文字：名字（类型）：描述1；描述2
    vector_text?: string | null;
    kept: boolean;
    reason: string | null;
  }[];
  entities: {
    entity_id: string;
    name: string | null;
    type: string | null;
    names: string[];
    score: number;
  }[];
  entity_relations: (GraphRetrievalRelation & {
    entity_id: string;
    entity_name: string | null;
  })[];
  relation_matches: (GraphRetrievalRelation & {
    keyword: string;
    also_entity: boolean;
  })[];
  tables: {
    entity: GraphRetrievalTable[];
    relation: GraphRetrievalTable[];
    unified?: GraphRetrievalTable[];
  };
  dropped_more: Record<string, number>;
  counts?: { entity_chunks: number; relation_chunks: number; chunks: number };
  settings?: Partial<
    Record<
      | "graph_entity_min_score"
      | "graph_entity_relation_limit"
      | "graph_entity_relation_quota"
      | "graph_entity_score_gap"
      | "graph_entity_top_k"
      | "graph_global_relation_quota"
      | "graph_name_top_k"
      | "graph_relation_min_score"
      | "graph_relation_rerank_candidates"
      | "graph_relation_rerank_min_score"
      | "graph_relation_return_limit"
      | "graph_relation_top_k",
      number
    >
  > & { graph_relation_grouping?: boolean };
  timings: Record<string, number>;
};
