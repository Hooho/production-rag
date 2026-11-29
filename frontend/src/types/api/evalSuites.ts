import type { EvalPreludeTurn } from "./evalDataset";
import type { EvalScoringGroup } from "./evalEvidence";

// ---- 专项评测集 ----
// 评测方式：retrieval 只检索，answer 完整回答再评审，dialogue 按顺序问完一段对话。
export type EvalSuiteMethod = "retrieval" | "answer" | "dialogue";

// 检索、回答方式用哪几路检索：混合（默认）、只用向量、只用关键词。
export type EvalSuiteSearchMode = "hybrid" | "dense" | "keyword";

export type EvalSuiteRunEntry = {
  id: string;
  status: "running" | "completed" | "failed" | "interrupted";
  created: string;
  finished: string | null;
  summary: {
    name: string;
    method: EvalSuiteMethod;
    count: number;
    passed: number;
  } | null;
};

export type EvalSuiteBrief = {
  id: string;
  name: string;
  description: string;
  method: EvalSuiteMethod;
  method_label: string;
  search_mode: EvalSuiteSearchMode;
  search_mode_label: string;
  created_by: string;
  created: string;
  updated: string;
  item_count: number;
  latest: EvalSuiteRunEntry | null;
};

export type EvalSuiteItem = {
  enabled?: boolean;
  answerable?: boolean;
  prelude?: EvalPreludeTurn[];
  evidence_groups?: EvalScoringGroup[];
  id: string;
  question: string;
  evidence?: string[];
  reference_answer?: string;
  turns?: string[];
  type?: string;
  created_by: string;
  created: string;
  updated: string;
};

export type EvalSuiteFull = EvalSuiteBrief & {
  items: EvalSuiteItem[];
  runs: EvalSuiteRunEntry[];
};

export type EvalSuiteItemInput = {
  version?: 1 | 2;
  answerable?: boolean;
  prelude?: EvalPreludeTurn[];
  evidence_groups?: EvalScoringGroup[];
  question: string;
  evidence?: string[];
  reference_answer?: string | null;
  turns?: string[];
  type?: string | null;
};
