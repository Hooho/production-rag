import type { EvalQuestion } from "./evalQuestions";
import type { EvalCompareKey } from "./evalAgentResults";
import type {
  EvalSummary,
  EvalParaphraseAnalysis,
  EvalSweepPoint,
  EvalMemoryVariant,
  EvalLimitPoint,
  EvalVariant,
  EvalFunnel,
  EvalHistoryMetrics,
} from "./evalMetrics";
import type { EvalConfig, EvalParams, EvalEffective } from "./evalRunConfig";
import type { EvalSpecialSection } from "./evalSuiteResults";

export type EvalRunBrief = {
  note?: string;
  note_updated?: string;
  note_updated_by?: string;
  id: string;
  // memory 是以前单独的多轮对话评测（现在并入专项评测集），旧记录仍然能打开。
  kind: "retrieval" | "generation" | "memory" | "special";
  // queued：一次跑多组配置时，还没轮到的组。
  status: "queued" | "running" | "completed" | "failed" | "interrupted";
  created: string;
  finished: string | null;
  commit: string;
  config: EvalConfig;
  summary: EvalSummary | null;
  // 历史列表直接带回指标说明所需统计，展开指标时不再请求完整逐题结果。
  history_metrics?: EvalHistoryMetrics | null;
  progress: { done: number; total: number } | null;
  error: string | null;
  // 发起时单独指定、只对这次评测生效的参数（只记改了的项）；空对象或没有表示全部跟随系统设置。
  params?: EvalParams;
  // 这次评测实际生效的模型、运行参数和提示词版本（开跑时记下，不含密钥）。
  effective?: EvalEffective;
  // 一次跑多组配置时属于哪个批次、第几组、组名。
  batch?: EvalBatchRef;
};

export type EvalBatchRef = {
  id: string;
  name: string;
  index: number;
  size: number;
  label: string;
};

export type EvalRun = EvalRunBrief & {
  by_type?: Record<string, EvalSummary>;
  funnel?: EvalFunnel;
  sweep?: EvalSweepPoint[];
  limit_sweep?: EvalLimitPoint[];
  // 多轮对话评测：每组对话记忆参数的结果。
  memory?: EvalMemoryVariant[];
  variants?: EvalVariant[];
  questions?: EvalQuestion[];
  paraphrase?: EvalParaphraseAnalysis | null;
  // 专项评测：每个专项一块结果。
  special?: EvalSpecialSection[];
  // 固定流程和 Agent 一起跑时，能回答的题按两边是否命中分成四类的题数。
  comparison?: Record<EvalCompareKey, number>;
  previous_id: string | null;
};

export type EvalComparisonRow = {
  key: string;
  label: string;
  direction: "higher" | "lower";
  base: number | null;
  target: number | null;
  delta: number | null;
  change: "better" | "worse" | "same" | "unknown";
};

// settings_diff：两次评测用的系统参数不同的项（设置页改过），分数变化可能来自参数而不是代码。
export type EvalComparison = {
  base: EvalRunBrief;
  target: EvalRunBrief;
  metrics: EvalComparisonRow[];
  settings_diff?: { key: string; base: unknown; target: unknown }[];
};

export type EvalSuite = { key: string; label: string; variants: string[] };
