export type EvalSummary = Record<string, number | null>;

export type EvalParaphraseMetric = {
  original: number | null;
  paraphrase: number | null;
  delta: number | null;
};
export type EvalParaphrasePair = {
  pair_id: string;
  original: { id: string; question: string };
  paraphrase: { id: string; question: string };
  statuses: Record<
    "pool" | "top" | "final",
    "stable" | "lost" | "gained" | "both_missed"
  >;
};
export type EvalParaphraseAnalysis = {
  pair_count: number;
  question_count: number;
  original: EvalSummary;
  paraphrase: EvalSummary;
  metrics: Record<string, EvalParaphraseMetric>;
  retention: Record<"pool" | "top" | "final", number | null>;
  pairs: EvalParaphrasePair[];
};
export type EvalSweepPoint = {
  threshold: number;
  false_reject_rate: number | null;
  false_accept_rate: number | null;
  recall_final: number | null;
};
// 「交给模型的段数」扫描：段数取 1 到候选池大小时的证据召回、全部证据都命中的题数、平均实际交给模型几段、被段数截断的题数。
export type EvalMemoryVariant = {
  name: string;
  label: string;
  trigger: number;
  keep: number;
  summary: {
    correctness: number | null;
    faithfulness: number | null;
    summarized_rate: number | null;
    input_tokens_avg: number | null;
  };
  dialogues: {
    id: string;
    question: string;
    turns: number;
    answer: string;
    route: string;
    summarized: boolean;
    input_tokens: number | null;
    judgement: { correctness?: number; correctness_reason?: string };
  }[];
};
export type EvalLimitPoint = {
  return_limit: number;
  recall_final: number | null;
  complete: number;
  answerable: number;
  multi_evidence_recall: number | null;
  multi_evidence: number;
  avg_returned: number | null;
  capped: number;
  total: number;
};
export type EvalVariant = {
  name: string;
  label: string;
  suite: string;
  options: Record<string, unknown>;
  summary: EvalSummary;
  funnel: EvalFunnel;
};
export type EvalFunnel = {
  total: number;
  pool: number;
  top: number;
  final: number;
};
export type EvalHistoryMetrics = {
  answerable_questions: number;
  unanswerable_questions: number;
  evidence_total: number;
  pool_chunks: number;
  pool_hits: number;
  top_total: number;
  top_chunks: number;
  top_hits: number;
  final_remaining: number;
  final_answerable_chunks: number;
  final_hits: number;
  false_reject_questions: number;
  false_accept_questions: number;
  // 最后交给模型的资料、Agent 拿到的资料里各有几条证据，被清空的有答案题数（旧记录没有）。
  given_hits?: number | null;
  agent_hits?: number | null;
  cleared_questions?: number | null;
  // 拿到的证据里，靠父块扩展拿到的条数（旧记录没有）。
  ext_hits?: number | null;
};
