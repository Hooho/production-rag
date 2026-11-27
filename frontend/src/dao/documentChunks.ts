import { request } from "./request";
import type { DocumentMetadata } from "./documentTypes";
import type {
  ChunkGraph,
  ChunkGraphBuild,
  ChunkGraphStatus,
} from "./graphChunkTypes";

export type DocumentChunk = {
  chunk_id: string;
  document_id: string;
  position: number;
  document_title: string;
  title: string;
  section_title: string | null;
  author: string | null;
  author_source: string | null;
  heading_path: string[];
  content: string;
  // Contextual Retrieval 生成的上下文说明；旧数据或生成失败时为空。
  context?: string | null;
  // 向量来源、复用自上一版本的哪个分片、上下文说明来源；早于这项记录的版本为空。
  vector_source?: ChunkSource | null;
  reused_from?: string | null;
  context_source?: "reused" | "cached" | "generated" | "failed" | null;
  source: string;
  char_count: number;
  token_count: number | null;
  // Token 数超过向量模型上限，超出部分被截断。
  truncated?: boolean | null;
  page_start: number | null;
  page_end: number | null;
  row_start?: number | null;
  row_end?: number | null;
  element_types: string[];
  element_indexes: number[];
  chunking_strategy: string | null;
  chunk_size: number | null;
  overlap: number | null;
  effective_chunk_size: number | null;
  effective_overlap: number | null;
  parser: string | null;
  parser_version: string | null;
  parse_strategy: string | null;
  // 知识图谱：这个版本最近一次建图里这一片的抽取情况；没建过图时为空。
  graph?: ChunkGraph | null;
};
export type DocumentChunkPage = {
  document_id: string;
  document: {
    document_id: string;
    title: string;
    filename: string;
    uploaded_at: string;
    updated_at: string;
    metadata: DocumentMetadata;
  };
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  average_length: number;
  // 按向量来源筛选时的来源，以及复用 / 新计算各有多少个分片（早于这项记录的版本都是 0）。
  source?: ChunkSource | null;
  source_counts?: { reused: number; computed: number };
  chunks: DocumentChunk[];
  // 知识图谱：最近一次建图的配置、各抽取状态的分片数、当前的筛选。
  graph?: ChunkGraphBuild | null;
  graph_counts?: Record<ChunkGraphStatus, number> | null;
  graph_status?: ChunkGraphStatus | null;
};
export type ChunkSource = "reused" | "computed";

export function listDocumentChunks(
  documentId: string,
  page: number,
  pageSize = 10,
  source?: ChunkSource | null,
  graphStatus?: ChunkGraphStatus | null,
) {
  return request<DocumentChunkPage>(
    `/documents/${documentId}/chunks?page=${page}&page_size=${pageSize}${source ? `&source=${source}` : ""}${graphStatus ? `&graph_status=${graphStatus}` : ""}`,
    {},
  );
}

// 分片原文：检索诊断里点「更多」时读这一片的正文。权限和检索范围一致，读不到就回 404。
export type ChunkOriginal = {
  chunk_id: string;
  title: string;
  heading: string | null;
  content: string;
};

export function getChunkOriginal(chunkId: string) {
  return request<ChunkOriginal>(`/chunks/${encodeURIComponent(chunkId)}`);
}

// 一次读多片原文：来源列要显示当前这一页分片的原文预览，不用一片一个请求。
export function getChunkOriginals(chunkIds: string[]) {
  return request<{ items: ChunkOriginal[] }>(
    `/chunks?ids=${encodeURIComponent(chunkIds.join(","))}`,
  );
}
