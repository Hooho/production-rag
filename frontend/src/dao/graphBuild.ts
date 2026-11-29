import type {
  GraphBuild,
  GraphSchemas,
  GraphEstimate,
  GraphBuildBody,
} from "../types/api/graphBuild";
import { request } from "./request";
import { graphQuery } from "./graphQuery";

export function getGraphSchemas() {
  return request<GraphSchemas>("/graph/schemas");
}

export function estimateDocumentGraph(
  documentId: string,
  schemaId?: string | null,
  provider?: string | null,
  model?: string | null,
) {
  return request<GraphEstimate>(
    `/documents/${documentId}/graph/estimate${graphQuery({ schema_id: schemaId, provider, model })}`,
  );
}

export function buildDocumentGraph(documentId: string, body: GraphBuildBody) {
  return request<GraphBuild>(`/documents/${documentId}/graph`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function buildGraphBatch(documentIds: string[], body: GraphBuildBody) {
  return request<{
    started: GraphBuild[];
    skipped: { document_id: string; title: string | null; reason: string }[];
  }>("/graph/builds", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, document_ids: documentIds }),
  });
}

export function stopDocumentGraph(documentId: string, buildId: string) {
  return request<GraphBuild>(`/documents/${documentId}/graph/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ build_id: buildId }),
  });
}

// 重试指定那次建图（buildId）里失败的分片；chunkId 只重试这一片。
export function retryDocumentGraph(
  documentId: string,
  buildId?: string | null,
  chunkId?: string | null,
) {
  return request<GraphBuild>(`/documents/${documentId}/graph/retry`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      build_id: buildId ?? null,
      chunk_id: chunkId ?? null,
    }),
  });
}
