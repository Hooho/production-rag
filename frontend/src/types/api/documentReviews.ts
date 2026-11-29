import type { DocumentChunkPage } from "./documentChunks";
import type {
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
