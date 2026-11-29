// ---- 评测语料库 ----
// status：imported 已导入评测账号（chunks 个分片）；stale 内容改过、下次评测重新导入；not_imported 还没导入（下次评测开跑时导入）；
// importing 正在导入。import_error 是上次点「导入」失败的原因。
export type EvalCorpusStatus =
  | "imported"
  | "stale"
  | "not_imported"
  | "importing";

export type EvalCorpusEntry = {
  graph_ready?: boolean;
  id: string;
  title: string;
  filename: string;
  sha256: string;
  char_count: number;
  created_by: string;
  created: string;
  missing: boolean;
  status: EvalCorpusStatus;
  chunks: number | null;
  import_error?: string | null;
};

export type EvalCorpusUpload = {
  added: { id: string; title: string; filename: string; char_count: number }[];
  rejected: { filename: string; reason: string }[];
};

export type EvalDocumentReference = EvalCorpusEntry & {
  document_id?: string;
  owner?: string;
  version?: number;
  graph_ready?: boolean;
};
