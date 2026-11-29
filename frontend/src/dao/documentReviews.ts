import type {
  DocumentReviewList,
  DocumentReviewDetail,
  DocumentProblems,
} from "../types/api/documentReviews";
import { request } from "./request";

import type {
  DocumentListing,
  DocumentReview,
} from "../types/api/documentTypes";

export function getDocumentReviews(status: "pending" | "done") {
  return request<DocumentReviewList>(
    `/admin/document-reviews?status=${status}`,
  );
}

export function getDocumentReview(id: string, page = 1) {
  return request<DocumentReviewDetail>(
    `/admin/document-reviews/${encodeURIComponent(id)}?page=${page}`,
  );
}

// documentId 是审核时看到的版本：上传者在这期间更新了文档，接口会拒绝，要重新看过再通过。
export function approveDocumentReview(id: string, documentId?: string) {
  return request<DocumentReviewDetail>(
    `/admin/document-reviews/${encodeURIComponent(id)}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(documentId ? { document_id: documentId } : {}),
    },
  );
}

export function rejectDocumentReview(id: string, note: string) {
  return request<DocumentReviewDetail>(
    `/admin/document-reviews/${encodeURIComponent(id)}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    },
  );
}

// 上架：documentId 是要上架的版本。返回 state=review 表示公开文档的新版本交给了管理员审核。
// note：管理员直接上架扫描有问题的版本时必填，说明为什么没问题。
export function listDocument(documentId: string, note?: string) {
  return request<{
    document_id: string;
    state: "listed" | "review";
    review: DocumentReview | null;
  }>(`/documents/${documentId}/list`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(note ? { note } : {}),
  });
}

export function unlistDocument(documentId: string) {
  return request<{ document_id: string; listing: DocumentListing }>(
    `/documents/${documentId}/unlist`,
    { method: "POST" },
  );
}

// 扫描有问题的版本：写明情况后提交管理员审核。
export function submitDocumentReview(documentId: string, note: string) {
  return request<DocumentReview>(`/documents/${documentId}/submit-review`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note }),
  });
}

export function getDocumentProblems(documentId: string) {
  return request<DocumentProblems>(`/documents/${documentId}/problems`);
}
