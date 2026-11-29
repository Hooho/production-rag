import type { EvalScoringGroup } from "./evalEvidence";

// 评测：题目、单次评测结果、历次评测列表与两次对比，字段与后端 app/evaluation 保持一致。
export type EvalItem = {
  prelude?: EvalPreludeTurn[];
  evidence_groups?: EvalScoringGroup[];
  id: string;
  question: string;
  type: string;
  answerable: boolean;
  evidence: string[];
  reference_answer: string;
  split: string;
  history?: string[];
  origin?: string;
  reviewed?: boolean;
  pair_id?: string;
  pair_role?: "original" | "paraphrase";
};

export type EvalDataset = {
  items: EvalItem[];
  types: string[];
  corpus: string[];
  reviewed_count?: number;
  pending_count?: number;
};

export type EvalPreludeTurn = {
  question: string;
  answer: string;
  confirmed: boolean;
};
