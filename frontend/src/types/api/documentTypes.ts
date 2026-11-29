import type { UploadGraphOption } from "./graphChunkTypes";

export type DocumentVisibility = "private" | "shared" | "public";

// 一份文档的一个版本。列表接口按逻辑文档返回当前版本，并在 pending 中给出更新但尚未生效的版本；
// 详情接口额外返回同一文档的全部版本历史。
export type DocumentVersionSummary = {
  document_id: string;
  version: number;
  status: string;
  error: string | null;
  filename?: string;
  created?: string;
  version_note?: string | null;
  is_current?: boolean;
};
export type DocumentStatus = {
  document_id: string;
  // 缺少上下文说明的分片数（没有说明或说明里混进了思考过程），以及服务端是否启用了 Contextual Retrieval。
  context_missing?: number;
  contextual_enabled?: boolean;
  doc_key?: string;
  title: string;
  filename: string;
  status: string;
  error: string | null;
  created?: string;
  updated?: string;
  version?: number;
  version_note?: string | null;
  is_current?: boolean;
  version_count?: number;
  pending?: DocumentVersionSummary | null;
  versions?: DocumentVersionSummary[];
  document_metadata?: DocumentMetadata;
  steps: DocumentStep[];
  // 文档权限：上传者、可见范围、共享部门，以及当前用户能否修改（只有上传者可以）。
  owner?: string;
  visibility?: DocumentVisibility;
  groups?: string[];
  can_edit?: boolean;
  // 上传者自己文档的公开申请：审核中或没通过（带原因）；通过、撤回或没申请过为空。
  publish_review?: DocumentReview | null;
  // 上架状态：listed 已上架、unlisted 已下架、never 还没上架过。
  listing?: DocumentListing;
  // 这一版最近一次版本类审核（提交说明、没通过的原因），只有上传者能看到。
  version_review?: DocumentReview | null;
};
export type DocumentListing = "listed" | "unlisted" | "never";
// Excel、CSV 的表格识别结果：每个工作表识别到几张表、表头在哪几行、是否认出了表头。
export type TableReport = {
  sheets: {
    sheet: string | null;
    tables: {
      title: string | null;
      first_row: number;
      last_row: number;
      columns: number;
      rows: number;
      header_rows: number[];
      header_depth: number;
      confidence: "high" | "low" | null;
      single_column: boolean;
      column_names: string[];
    }[];
    text_only: boolean;
    empty: boolean;
  }[];
  hidden_sheets: string[];
};
export type DocumentMetadata = {
  mime_type?: string | null;
  file_size_bytes?: number | null;
  sha256?: string | null;
  parser?: string | null;
  parser_version?: string | null;
  parse_strategy?: string | null;
  table_structure_inference?: boolean | null;
  ocr_languages?: string[] | null;
  table_report?: TableReport | null;
  page_count?: number | null;
  author?: string | null;
  author_source?: string | null;
  parse_duration_ms?: number | null;
  processing_duration_ms?: number | null;
  // 导入时的注入扫描：规则逐片检查，注入检测模型逐片打分；模型没参与时 model 为空、model_error 写原因。
  injection_scan?: InjectionScan | null;

  chunking_strategy?: string | null;
  chunk_size?: number | null;
  overlap?: number | null;
  embedding_model?: string | null;
  embedding_dimension?: number | null;
  // 上传时的图检索设置：开启时处理完自动建图。
  graph?: UploadGraphOption | null;
};
export type DocumentStep = {
  step_id: string;
  step_order: number;
  stage: string;
  title: string;
  // warning：步骤跑完了但结果有问题（安全扫描发现疑似注入）。
  status:
    | "pending"
    | "running"
    | "completed"
    | "failed"
    | "warning"
    | "stopped";
  detail: string;
  result?: Record<string, unknown> | null;
  duration_ms?: number | null;
};

// 公开审核（只有管理员）：普通用户申请公开、公开文档的新版本，通过后才对所有人生效。
export type DocumentReviewKind = "publish" | "version" | "flagged" | "share";
export type DocumentReviewStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "superseded";
export type DocumentReview = {
  id: string;
  doc_key: string;
  kind: DocumentReviewKind;
  kind_label: string;
  document_id: string;
  version: number | null;
  chunk_count: number | null;
  status: DocumentReviewStatus;
  status_label: string;
  requested_by: string;
  created: string;
  reviewed_by: string | null;
  reviewed: string | null;
  note: string | null;
  // 上传者提交时写的说明（扫描有问题的版本说明为什么没问题）。
  request_note?: string | null;
};

// 导入时的注入扫描结果。
export type InjectionScanHit = {
  position: number;
  source: "rule" | "model";
  rule: string;
  text: string;
  score?: number;
};
export type InjectionScan = {
  checked: number;
  rule_hits: number;
  model_hits: number;
  model: string | null;
  model_error: string | null;
  threshold: number | null;
  scanned: string;
  hits: InjectionScanHit[];
};
