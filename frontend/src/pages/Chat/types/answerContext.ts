import type { ContextRelation } from "../../../types/api/retrievalTypes";

type AnswerPart = {
  chunk_id?: string;
  position?: number | null;
  chars?: number | null;
  hit?: boolean;
  context?: string | null;
};
export type AnswerSource = {
  id: string;
  title?: string;
  heading?: string | null;
  version?: number | null;
  page_start?: number | null;
  chars?: number;
  chunk_id?: string;
  position?: number | null;
  parts?: AnswerPart[];
  injection?: number;
};
export type AnswerContext = {
  note?: string;
  sources?: AnswerSource[];
  // 图谱关系（G 编号），拼在检索来源后面；旧记录没有。
  relations?: ContextRelation[];
  // 回答里引用的编号（引用检查的结果）。
  cited?: string[];
  profile?: Array<{ category?: string; content?: string }>;
};
