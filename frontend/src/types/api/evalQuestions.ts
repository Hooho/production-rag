import type { EvalFlowFields } from "./evalRetrievalResults";
import type {
  ContextRelation,
  RetrievalDiagnosticsData,
} from "./retrievalTypes";
import type { EvalPreludeTurn } from "./evalDataset";
import type { EvalEvidence } from "./evalEvidence";
import type { EvalCompareKey, EvalAgentQuestion } from "./evalAgentResults";
import type { Source } from "./chat";

export type EvalStage = {
  recall: number | null;
  rr: number;
  rank: number | null;
};

export type EvalJudgement = {
  refused: boolean;
  faithfulness: number;
  correctness: number;
  citation: number;
  faithfulness_reason: string;
  correctness_reason: string;
  citation_reason: string;
  judge: string;
};
export type EvalSufficiency = {
  checked: boolean;
  verdict: "sufficient" | "partial" | "insufficient" | null;
  missing?: string | string[] | null;
  retried?: boolean;
  retry_query?: string | null;
  refused?: boolean;
  source_count?: number | null;
  // 完整检索流程（检索评测也做判断后才有）：每次判断的结论、判断次数、是否用了补充检索的结果。
  judgements?: {
    verdict: string;
    missing: string;
    rewrite_query: string;
    error?: string;
  }[];
  calls?: number;
  errors?: number;
  retry_used?: boolean;
};
export type EvalQuestion = {
  relations?: ContextRelation[];
  relation_hits?: number;
  prelude?: EvalPreludeTurn[];
  reference_answer?: string | null;
  id: string;
  question: string;
  type: string;
  answerable: boolean;
  evidence_count: number;
  stages: { pool: EvalStage; top: EvalStage; final: EvalStage };
  lost_stage: "recall" | "rerank" | "threshold" | null;
  evidence: EvalEvidence[];
  // 历史记录的真实说明需要统计每道题实际进入候选池的 chunk 数，完整评测结果才会返回这组数据。
  pool?: { p: number | null; ev: number[] }[];
  returned: number;
  max_probability: number | null;
  latency_ms: number;
  queries: string[];
  rerank_query: string;
  query_source: string;
  diagnostics?: RetrievalDiagnosticsData;
  sources?: Source[];
  answer?: string;
  cited?: string[];
  sufficiency?: EvalSufficiency;
  judgement?: EvalJudgement;
  pair_id?: string | null;
  pair_role?: "original" | "paraphrase" | null;
  // 勾选了 Agent 时：这道题 Agent 的检索日志和最后命中；compare 是一起跑时的逐题分类（只有能回答的题有）。
  agent?: EvalAgentQuestion;
  compare?: EvalCompareKey;
  // 交给回答模型的资料（含父块扩展）里的证据比例；和 Agent 比较时用它（旧记录没有，用过滤后 Recall）。
  given_recall?: number | null;
  // 列表里题目下方的补充说明（专项里用来显示「Agent 新通过」这类和上次的比较）。
  note?: string;
  // 列表里显示的序号：专项题的编号是数据库里的长 id，显示成 1、2、3（调参题的编号本身就是 q01 这种，不用）。
  seq?: number;
} & EvalFlowFields;
