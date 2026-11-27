import { request } from "./request";
import type { DocumentChunkPage } from "./documentChunks";
import type {
  DocumentListing,
  DocumentMetadata,
  DocumentReview,
  DocumentVisibility,
  InjectionScan,
} from "./documentTypes";

export type DocumentReviewItem = DocumentReview & {
  title: string;
  owner: string;
  filename: string;
  visibility: DocumentVisibility;
};
export type DocumentReviewList = {
  items: DocumentReviewItem[];
  pending: number;
  kinds: Record<string, string>;
  statuses: Record<string, string>;
};
export type DocumentReviewDetail = {
  review: DocumentReview;
  document: {
    document_id: string;
    title: string;
    owner: string;
    filename: string;
    version: number;
    status: string;
    created: string;
    version_note: string | null;
    metadata: DocumentMetadata;
  } | null;
  visibility: DocumentVisibility;
  current_version: number | null;
  chunks: DocumentChunkPage | null;
  // 安全扫描有问题的分片（原文和命中位置）。
  problems: DocumentProblems | null;
  can_decide: boolean;
  blocked_reason: string | null;
};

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

// 安全扫描有问题的分片：spans 是规则命中的位置（分片正文里的字符下标），model_score 是注入检测模型判断的攻击概率。
export type ProblemChunk = {
  position: number;
  chunk_id: string;
  content: string;
  spans: { start: number; end: number; rule: string; label: string }[];
  model_score: number | null;
  heading_path: string[];
  page_start: number | null;
  page_end: number | null;
};
export type DocumentProblems = {
  document_id: string;
  status: string;
  scan: InjectionScan | null;
  chunks: ProblemChunk[];
};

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
