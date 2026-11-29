import { request } from "./request";
import type {
  DocumentReview,
  DocumentStatus,
  DocumentVisibility,
} from "../types/api/documentTypes";

export function getDocument(documentId: string) {
  return request<DocumentStatus>(`/documents/${documentId}`);
}

// 删除一个已完成或失败的文档及其检索索引。
export function deleteDocument(documentId: string) {
  return request<{
    document_id: string;
    deleted: boolean;
    chunk_count: number;
  }>(`/documents/${documentId}`, {
    method: "DELETE",
  });
}

// 让处理失败的文档版本重新进入解析队列。
export function retryDocument(documentId: string) {
  return request<{ document_id: string; status: string }>(
    `/documents/${documentId}/retry`,
    {
      method: "POST",
    },
  );
}

// 为已完成版本里上下文说明生成失败的分片补生成说明，由 worker 在后台执行。
export function retryDocumentContexts(documentId: string) {
  return request<{ document_id: string; status: string }>(
    `/documents/${documentId}/contexts/retry`,
    {
      method: "POST",
    },
  );
}

export function listDocuments() {
  return request<{ documents: DocumentStatus[] }>("/documents");
}

// 修改文档可见范围，只有上传者可以调用。
export function updateDocumentPermission(
  documentId: string,
  visibility: DocumentVisibility,
  groups: string[],
) {
  // 普通用户改成「所有人」时可见范围不变，publish_review 是提交的公开申请（status=pending）。
  return request<{
    document_id: string;
    visibility: DocumentVisibility;
    groups: string[];
    publish_review: DocumentReview | null;
  }>(`/documents/${documentId}/permission`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visibility, groups }),
  });
}
