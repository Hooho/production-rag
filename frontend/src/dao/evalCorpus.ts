import type {
  EvalCorpusEntry,
  EvalCorpusUpload,
  EvalDocumentReference,
} from "../types/api/evalCorpus";
import type { DocumentChunkPage } from "../types/api/documentChunks";
import { request, requestEmpty } from "./request";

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
