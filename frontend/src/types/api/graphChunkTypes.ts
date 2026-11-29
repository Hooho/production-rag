// 知识图谱（第 1 期）：字段和后端 app/graph、app/api/graph_routes.py 保持一致。
export type ChunkGraphStatus =
  | "extracted"
  | "reused"
  | "failed"
  | "empty"
  | "pending";
export type UploadGraphOption = {
  enabled: boolean;
  schema_id?: string | null;
  provider?: string | null;
  model?: string | null;
};
export type GraphBuildStatus =
  | "awaiting_review"
  | "stopped"
  | "queued"
  | "running"
  | "completed"
  | "partial"
  | "failed";

export type ChunkGraphBuild = {
  build_id: string;
  status: GraphBuildStatus;
  schema_name: string;
  provider: string;
  model: string;
  prompt_tag: string;
};
export type GraphMethod =
  | "new"
  | "exact"
  | "normalized"
  | "canonical"
  | "alias";
export type ChunkGraphMention = {
  name: string;
  canonical: string | null;
  type: string;
  type_fixed_from?: string | null;
  description?: string | null;
  entity_id?: string;
  entity_name?: string;
  resolve_method?: GraphMethod;
  method_label?: string;
};
export type ChunkGraphRelation = {
  source: string;
  target: string;
  category: string;
  description: string;
  evidence: string;
  source_entity?: string | null;
  target_entity?: string | null;
};
export type ChunkGraph = {
  model?: string;
  prompt_tag?: string;
  parsed_result?: {
    entities?: ChunkGraphMention[];
    relations?: ChunkGraphRelation[];
  } | null;
  current_relations?: {
    id: string;
    source_entity: string;
    target_entity: string;
    category: string;
    description: string;
    evidence: string;
  }[];
  processing?: {
    name: string;
    entity_name: string;
    method_label: string;
    scope_label: string;
    review?: unknown;
  }[];
  status: "extracted" | "reused" | "failed";
  empty: boolean;
  error: string | null;
  reused_from: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  duration_ms: number | null;
  prompt: { role: string; content: string }[] | null;
  raw_output: string | null;
  mentions: ChunkGraphMention[];
  relations: ChunkGraphRelation[];
  dropped: { kind: string; item: unknown; reason: string }[];
};
