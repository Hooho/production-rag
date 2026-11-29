import type { EvalRunBrief } from "../../../types/api/evalRuns";
import { formatDuration as formatMs } from "../../../utils/format";
import { formatPoints } from "./score";

export function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${(value * 100).toFixed(1)}%`;
}

export function formatScore(value: number | null | undefined, digits = 3) {
  if (value === null || value === undefined) return "—";
  return value.toFixed(digits);
}
// 每个指标的显示方式：比例用百分比，MRR 用小数，耗时用时分秒。
export function formatMetric(key: string, value: number | null | undefined) {
  if (key.startsWith("mrr")) return formatScore(value);
  if (key === "score" || key === "agent_score") return formatPoints(value);
  if (key === "rescued_count")
    return value === null || value === undefined ? "—" : `${value} 题`;
  if (key === "avg_judge_calls")
    return value === null || value === undefined
      ? "—"
      : `${value.toFixed(2)} 次`;
  if (key.includes("_ms")) return formatMs(value);
  return formatPercent(value);
}

// 指标名里带上本次评测实际的 K 值（候选池大小、返回数量），读者不用再去翻配置。
export function metricLabel(key: string, run: EvalRunBrief) {
  const pool = run.config.pool_size ?? 20;
  const top = run.config.return_limit ?? 6;
  const labels: Record<string, string> = {
    recall_pool: `召回 Recall@${pool}`,
    recall_top: `重排 Recall@${top}`,
    recall_final: "过滤后 Recall",
    recall_given: "固定流程资料命中率",
    score: "固定流程得分",
    recall_given_first: "第一次检索交给模型的资料命中率",
    ext_hit_rate: "扩展命中率",
    recall_direct: "检索命中率",
    rescued_count: "补充检索救回",
    wrong_clear_rate: "误清空率",
    right_clear_rate: "正确清空率",
    retry_rate: "补充检索比例",
    avg_judge_calls: "平均判断次数",
    flow_latency_avg_ms: "完整检索平均耗时",
    mrr_pool: `召回 MRR@${pool}`,
    mrr_top: `重排 MRR@${top}`,
    mrr_final: "过滤后 MRR",
    false_reject_rate: "误杀率",
    false_accept_rate: "漏放率",
    latency_avg_ms: "平均耗时",
    latency_p95_ms: "P95 耗时",
    faithfulness: "忠实度",
    correctness: "正确性",
    refusal_accuracy: "拒答正确率",
    citation_validity: "引用有效性",
  };
  return labels[key] ?? key;
}

// 生成指标的卡片说明和表格提示统一使用确认后的文案，避免同一指标在不同位置出现两套解释。
export const GENERATION_METRIC_EXPLANATIONS: Record<string, string> = {
  faithfulness: "回答的内容都有资料依据。",
  correctness: "和标准答案要点一致。",
  refusal_accuracy: "系统判断所有题目的回答/拒答决定都正确。",
  citation_validity: "引用的资料能支撑对应内容。",
};

// 完整检索流程（改写 → 检索 → 充分性判断 → 补充检索）的指标说明，和线上用户实际拿到的资料一致。
export const FLOW_METRIC_EXPLANATIONS: Record<string, string> = {
  recall_given_first: "判断之前，第一次检索的资料里有计分项的比例。",
  recall_given: "最后交给大模型写答案的资料里，包含题目的计分项的比例",
  rescued_count: "补充检索后拿到更多计分项的题。",
  wrong_clear_rate: "有答案却被判资料不足、清空的比例，越低越好。",
  right_clear_rate: "没答案、被清空的比例，越高越好。",
  retry_rate: "触发补充检索的比例。",
  avg_judge_calls: "每题平均判断几次。",
  flow_latency_avg_ms: "改写 + 检索 + 判断 + 补充检索。",
  ext_hit_rate: "拿到的计分项里，只在父块扩展拼进来的分片里的比例",
  recall_direct: "不算父块扩展，检索本身命中的计分项占全部计分项的比例",
};

export const METRIC_HINTS: Record<string, string> = {
  recall_pool: "计分项进了候选池的比例",
  recall_top: "重排后前几名里计分项的比例",
  recall_final: "阈值过滤后计分项的比例",
  mrr_pool: "越接近 1，计分项排得越靠前",
  mrr_top: "越接近 1，计分项排得越靠前",
  mrr_final: "越接近 1，计分项排得越靠前",
  false_reject_rate: "有答案的题一段资料都没拿到，越低越好",
  false_accept_rate: "没答案的题仍拿到资料，越低越好",
  latency_avg_ms: "召回 + 重排",
  ...GENERATION_METRIC_EXPLANATIONS,
};
