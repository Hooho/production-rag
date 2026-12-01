import type { CheckStepName } from "../../../types/api/graphChecks";
import { formatDuration, isDurationField } from "../../../utils/format";
import { formatResultLabel } from "../../../utils/formatResultLabel";

export function stepResultValue(key: string, value: unknown) {
  if (isDurationField(key, value)) return formatDuration(value);
  return typeof value === "string" ? value : JSON.stringify(value);
}

// 文档处理步骤结果整行的纯文字，用来判断是否需要折叠。
export function stepResultText(result: Record<string, unknown>) {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(result))
    parts.push(`${formatResultLabel(key)}：${stepResultValue(key, value)}`);
  return parts.join(" · ");
}

// 文档最终失败时，在失败的那一步旁边放"重试"按钮；重试会从解析重新开始整份文档的处理。
// 文档已完成但有分片的上下文说明生成失败时，在"生成分片上下文"这一步放"补全"按钮，只重做失败的分片。
// 处理流程里合成一行「图谱检查」的步骤。
export const CHECK_STEP_IDS: [CheckStepName, string][] = [
  ["glean", "graph_check_glean"],
  ["relation", "graph_check_relation"],
  ["type", "graph_check_type"],
  ["split", "graph_check_split"],
];
export const CHECK_ROW_IDS = new Set([
  ...CHECK_STEP_IDS.map(([, id]) => id),
  "graph_review",
  "graph_rewrite",
]);
