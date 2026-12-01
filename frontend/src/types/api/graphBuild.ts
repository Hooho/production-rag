import type { GraphBuildStatus } from "./graphChunkTypes";

export type GraphBuild = {
  id: string;
  space: string;
  document_id: string;
  doc_key: string;
  schema_id: string;
  schema_name?: string;
  provider: string;
  model: string;
  prompt_tag: string;
  status: GraphBuildStatus;
  active: boolean;
  trigger: "upload" | "manual" | "batch" | "version";
  total: number;
  extracted: number;
  reused: number;
  failed: number;
  entity_count: number;
  relation_count: number;
  input_tokens: number;
  output_tokens: number;
  note: string | null;
  error: string | null;
  created_by: string;
  created: string;
  updated: string;
  finished: string | null;
};

export type GraphSchema = {
  id: string;
  name: string;
  source: "default" | "recommended" | "custom";
  version: number;
  entity_types: { name: string; description: string; examples?: string[] }[];
  relation_categories: { name: string; description: string }[];
  note: string;
  created_by: string;
  created: string;
};

export type GraphSchemas = {
  schemas: GraphSchema[];
  default_id: string;
  matching: { normalize: string[]; merge: string[] };
  prompt: { id: string; tag: string; system: string; example_user: string };
  model_mode: string;
};

export type GraphEstimate = {
  document_id: string;
  schema_id: string;
  provider: string;
  model: string;
  prompt_tag: string;
  total: number;
  reusable: number;
  to_extract: number;
};

export type GraphBuildBody = {
  schema_id?: string | null;
  llm?: { provider: string; model?: string | null } | null;
};
