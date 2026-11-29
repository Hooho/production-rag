import type { GraphBuild } from "./graphBuild";
import type { GraphMethod, UploadGraphOption } from "./graphChunkTypes";

export type GraphNode = {
  id: string;
  name: string;
  type: string;
  relation_count: number;
  mention_count: number;
  focus: boolean;
  hidden_neighbors: number;
  hidden_neighbors_by_category?: Record<string, number>;
};

export type GraphEdge = {
  id: string;
  source: string;
  target: string;
  count: number;
  categories: string[];
  descriptions: string[];
};

export type GraphNetwork = {
  center_id?: string | null;
  nodes: GraphNode[];
  edges: GraphEdge[];
  total_entities: number;
  total_relations: number;
  limit: number;
};

export type GraphEntityRow = {
  id: string;
  name: string;
  type: string;
  description: string | null;
  mention_count: number;
  name_count: number;
  chunk_count: number;
  document_count: number;
  relation_count: number;
};

export type GraphRelationRow = {
  id: string;
  build_id: string;
  document_id: string;
  chunk_id: string;
  category: string;
  description: string | null;
  evidence: string | null;
  origin: string;
  source_name: string;
  target_name: string;
  source_id: string;
  source_entity: string;
  source_type: string;
  target_id: string;
  target_entity: string;
  target_type: string;
  position: number;
  direction?: "out" | "in";
  document_title?: string | null;
};

export type GraphMergeRow = {
  scope: "new" | "document" | "global" | "unknown";
  scope_label: string;
  name: string;
  canonical: string;
  type: string;
  entity_id: string;
  entity_name: string;
  method: GraphMethod;
  method_label: string;
  // 二次检查合并的来源：人工确认（模型建议）/ 人工添加 / 两者都有；其他方法为空。
  review_source?: "confirmed" | "manual" | "mixed" | null;
  positions: number[];
  chunk_ids: string[];
  // 二次检查人工确认的合并：来自哪几条建议（可以在合并记录里标记撤销）。
  review?: {
    proposal_ids: string[];
    name: string;
    type: string;
    reason: string;
    approved_by?: string;
    // 这个名字是哪几条建议带进来的（人工添加的编号 m 开头）；旧记录为空。
    via?: string[] | null;
  } | null;
};

export type GraphPage<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

export type GraphView = "network" | "entities" | "relations" | "merges";

// 图谱版本：每次写入图谱存成一个版本，检索和全局图谱只用生效（active）的那个。
export type GraphVersion = {
  id: string;
  build_id: string;
  number: number;
  active: boolean;
  // build 建图写入；retry 补跑分片后写入；check 图谱检查确认写入
  origin: "build" | "retry" | "check";
  summary: {
    entity_count?: number;
    relation_count?: number;
    mention_count?: number;
    changes?: string;
  };
  note: string | null;
  created_by: string;
  created: string;
};

export type DocumentGraphData = {
  matches?: { id: string; name: string; type: string }[];
  build: GraphBuild | null;
  history: GraphBuild[];
  // 正在显示的版本（默认是生效版本），以及这份文档保留的全部版本（新的在前）。
  version?: GraphVersion | null;
  versions?: GraphVersion[];
  can_build: boolean;
  processed: boolean;
  settings: UploadGraphOption | null;
  stats?: {
    entity_count: number;
    relation_count: number;
    type_counts: Record<string, number>;
    category_counts: Record<string, number>;
    status_counts: Record<
      "extracted" | "reused" | "failed" | "empty" | "pending",
      number
    >;
  };
  network?: GraphNetwork;
  entities?: GraphPage<GraphEntityRow>;
  relations?: GraphPage<GraphRelationRow>;
  merges?: GraphPage<GraphMergeRow>;
};

export type GraphEntityDetail = {
  entity: {
    id: string;
    name: string;
    type: string;
    description: string | null;
    origin: string;
    created: string;
  };
  names: {
    name: string;
    method: GraphMethod;
    method_label: string;
    count: number;
    positions: number[];
    chunk_ids: string[];
    descriptions: string[];
  }[];
  documents: {
    document_id: string;
    title: string | null;
    mention_count: number;
    relation_count: number;
  }[];
  relations: GraphRelationRow[];
};

export type GraphOverview = {
  documents: { document_id: string; title: string }[];
  network: GraphNetwork;
  type_counts: Record<string, number>;
  category_counts: Record<string, number>;
  matches: { id: string; name: string; type: string }[];
};

export type GraphRelationDetail = GraphRelationRow & { chunk_content: string };
