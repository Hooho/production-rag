import type {
  DocumentChunkPage,
  ChunkSource,
  ChunkOriginal,
} from "../types/api/documentChunks";
import { request } from "./request";

import type { ChunkGraphStatus } from "../types/api/graphChunkTypes";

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

export function getChunkOriginal(chunkId: string) {
  return request<ChunkOriginal>(`/chunks/${encodeURIComponent(chunkId)}`);
}

// 一次读多片原文：来源列要显示当前这一页分片的原文预览，不用一片一个请求。
export function getChunkOriginals(chunkIds: string[]) {
  return request<{ items: ChunkOriginal[] }>(
    `/chunks?ids=${encodeURIComponent(chunkIds.join(","))}`,
  );
}
