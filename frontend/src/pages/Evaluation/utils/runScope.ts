import type { EvalConfig } from "../../../types/api/evalRunConfig";

export const SPLIT_LABELS: Record<string, string> = {
  dev: "开发集",
  holdout: "留出集",
  all: "全部已审核题目",
};
// 一次评测的题目范围：选了自建题集就写题集名字（这时 split 固定是 all，不能按 split 显示），否则按 split。
export function scopeLabel(config: EvalConfig | undefined) {
  if (config?.suite_ids?.length)
    return config.suite_names?.length
      ? config.suite_names.join("、")
      : "自建题集";
  return SPLIT_LABELS[config?.split ?? ""] ?? config?.split ?? "—";
}
// 丢失阶段的说明：告诉读者该去优化哪一环。
