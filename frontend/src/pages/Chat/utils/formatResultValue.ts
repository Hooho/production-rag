import { formatDuration, isDurationField } from "../../../utils/format";
import { formatResultLabel } from "../../../utils/formatResultLabel";

export function formatResultValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "无";
  // 布尔值显示成中文：以前直接显示 true / false。
  if (typeof value === "boolean") return value ? "是" : "否";
  if (Array.isArray(value))
    return value.map(formatResultValue).join("\n") || "无";
  if (typeof value === "object")
    return (
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(
          ([key, nested]) =>
            `${formatResultLabel(key)}：${isDurationField(key, nested) ? formatDuration(nested) : formatResultValue(nested)}`,
        )
        .join("\n") || "无"
    );
  return String(value);
}
