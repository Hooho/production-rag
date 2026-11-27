import type { InspectionStatus } from "./inspection";

export type InspectionIssueDetail = {
  signals?: Record<string, number>;
  questions?: string[];
  missing?: { text: string; count: number }[];
  comments?: string[];
  chunk_key?: string;
  document_title?: string;
  preview?: string;
  doc_key?: string;
  cited?: number;
  negative_rate?: number;
  last_step?: string;
  last_step_label?: string;
  error?: string;
  status_code?: number;
  resolution?: string;
  // 拒答分类：离线重跑检索得出的结论，只有知识缺口有。
  diagnosis?: InspectionDiagnosis;
  // 标记已处理后验证没通过时的说明。
  verification?: { passed: boolean; at: string; message: string };
  reopened?: {
    at: string;
    previous_status: InspectionStatus;
    new_occurrences: number;
  };
  // 系统问题最近一次重新提问验证的结果。
  recheck?: InspectionRecheck;
  // 关联记录上"重新提问"的最近一次结果，键是 "run:编号" 或 "error:编号"。
  replays?: Record<string, InspectionReplay>;
  // 解析质量：检查的是哪份文档的哪个版本、分片数和字数、发现的问题。
  filename?: string;
  version?: number;
  chunks?: number;
  chars?: number;
  checked?: string;
  checked_by?: string;
  problems?: InspectionParseProblem[];
};
export type InspectionParseProblem = {
  code: "empty" | "garbled" | "spaced" | "repeated" | "fragments";
  label: string;
  value: number;
  message: string;
  examples: string[];
};
export type InspectionRecheck = {
  at: string;
  trigger: "inspection" | "manual";
  by: string | null;
  question: string;
  owner: string;
  passed: boolean;
  message: string;
  answer?: string;
  route?: string;
  error?: string;
};
// 以提问人的身份把问题完整再问一遍的结果；出错时只有 error。
export type InspectionReplay = {
  at: string;
  by: string;
  question: string;
  owner: string;
  answer?: string;
  route?: string;
  refused?: boolean;
  top_score?: number | null;
  citation?: { passed: boolean; reason: string | null } | null;
  duration_ms?: number | null;
  sources?: { id: string; title: string; score?: number | null }[];
  error?: string;
};
export type InspectionDiagnosisCategory =
  | "answerable"
  | "permission"
  | "routing"
  | "retrieval"
  | "content"
  | "out_of_scope"
  | "unknown";
export type InspectionDiagnosisDocument = {
  title: string;
  doc_key: string;
  owner: string;
  visibility: string;
  visibility_label?: string | null;
  groups: string[];
  score?: number | null;
};
// 重新检索时得分最高的几段资料：scope=mine 是按提问人权限检索到的，all 是全库检索到、提问人看不到的。
export type InspectionDiagnosisChunk = {
  chunk_id: string;
  scope: "mine" | "all";
  title: string;
  version?: number | null;
  page_start?: number | null;
  heading?: string | null;
  score: number;
  passed: boolean;
  visible: boolean;
  text: string;
  truncated: boolean;
};
export type InspectionDiagnosis = {
  category: InspectionDiagnosisCategory;
  label: string;
  checked_at: string;
  counts: Partial<Record<InspectionDiagnosisCategory, number>>;
  thresholds?: { min_score: number; near_miss: number; out_of_scope: number };
  // inspection：巡检时自动验证；manual：管理员点了"重新检索"。
  trigger?: "inspection" | "manual";
  checked_by?: string | null;
  questions: {
    question: string;
    owner: string;
    category: InspectionDiagnosisCategory;
    label: string;
    reason?: string;
    user_top: number | null;
    full_top: number | null;
    documents: InspectionDiagnosisDocument[];
    chunks?: InspectionDiagnosisChunk[];
    // 问题提到了业务数据时，用当前的意图识别和分流规则判断会分到哪里；rerouted 表示现在会分到数据查询。
    routing?: {
      route: string;
      route_label: string;
      classifier?: string | null;
      reason?: string | null;
      data_types: string[];
    };
    rerouted?: boolean;
  }[];
};
