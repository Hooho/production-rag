import type { EvalRun } from "../../../types/api/evalRuns";
import type { EvalSufficiency } from "../../../types/api/evalQuestions";

export const SUFFICIENCY_LABELS: Record<string, string> = {
  sufficient: "资料充分",
  partial: "资料部分充分",
  insufficient: "资料不足",
};

// 统一补充检索结果中的缺失信息格式，兼容历史数据可能保存为字符串或数组的情况。
export function sufficiencyMissingText(value: EvalSufficiency["missing"]) {
  if (Array.isArray(value)) return value.join("、");
  return value || "";
}

type SufficiencyStats = {
  observed: number;
  checked: number;
  sufficient: number;
  partial: number;
  insufficient: number;
  retried: number;
  retryQuestions: number;
  retryFinalChunks: number;
};

// 汇总生成评测保存的充分性结论；补充检索后的 chunk 数只统计触发过补检的题，避免和首次检索混在一起。
export function summarizeSufficiency(run: EvalRun): SufficiencyStats | null {
  const stats: SufficiencyStats = {
    observed: 0,
    checked: 0,
    sufficient: 0,
    partial: 0,
    insufficient: 0,
    retried: 0,
    retryQuestions: 0,
    retryFinalChunks: 0,
  };
  for (const question of run.questions ?? []) {
    const sufficiency = question.sufficiency;
    if (!sufficiency) continue;
    stats.observed += 1;
    if (!sufficiency.checked) continue;
    stats.checked += 1;
    if (sufficiency.verdict === "sufficient") stats.sufficient += 1;
    if (sufficiency.verdict === "partial") stats.partial += 1;
    if (sufficiency.verdict === "insufficient") stats.insufficient += 1;
    if (sufficiency.retried) {
      stats.retried += 1;
      if (typeof sufficiency.source_count === "number") {
        stats.retryQuestions += 1;
        stats.retryFinalChunks += sufficiency.source_count;
      }
    }
  }
  return stats.observed > 0 ? stats : null;
}
