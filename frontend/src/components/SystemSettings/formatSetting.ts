import type {
  RuntimeSettingItem,
  RuntimeSettingValue,
} from "../../types/api/runtimeSettings";
import { META } from "../../utils/runtimeSettings/settingMetadata";

const THEME_LABELS: Record<string, string> = {
  blue: "蓝调",
  green: "绿调（青绿）",
  count: "按条数",
  tokens: "按 token 预算",
  log: "只记录",
  block: "拦截",
};
// 选项的显示文字：设置页下拉框和「为什么不生效」的原因共用。
export function choiceLabel(value: unknown) {
  const text = String(value);
  return (
    THEME_LABELS[text] ??
    (TIMEZONE_LABELS[text] ? `${TIMEZONE_LABELS[text]}（${text}）` : text)
  );
}

const TIMEZONE_LABELS: Record<string, string> = {
  "Asia/Shanghai": "北京时间",
  "Asia/Hong_Kong": "香港",
  "Asia/Taipei": "台北",
  "Asia/Tokyo": "东京",
  "Asia/Singapore": "新加坡",
  "Europe/London": "伦敦",
  "Europe/Berlin": "柏林",
  "America/New_York": "纽约",
  "America/Los_Angeles": "洛杉矶",
  UTC: "UTC",
};

export function formatValue(
  item: RuntimeSettingItem,
  value: RuntimeSettingValue | null | undefined,
) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "开" : "关";
  const meta = META[item.key];
  if (typeof value === "number" && meta?.percent)
    return `${Math.round(value * 100)}%`;
  if (item.key === "ui_theme" || item.key === "injection_vector_action")
    return THEME_LABELS[String(value)] ?? String(value);
  if (item.key === "business_tz")
    return `${TIMEZONE_LABELS[String(value)] ?? value}（${value}）`;
  return `${value}${meta?.unit ? ` ${meta.unit}` : ""}`;
}

export function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
