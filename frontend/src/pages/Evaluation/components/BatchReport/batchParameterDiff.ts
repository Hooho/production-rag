import type { RuntimeSettingValue } from "../../../../types/api/runtimeSettings";
import { settingLabel } from "../../../../utils/runtimeSettings/settingMetadata";

export const PROMPT_LABELS: Record<string, string> = {
  intent: "改写提示词",
  sufficiency: "充分性判断提示词",
  answer: "回答提示词",
  agent: "Agent 提示词",
};

export function formatValue(value: RuntimeSettingValue | null) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "开" : "关";
  return String(value);
}

export function diffLabel(key: string) {
  if (key.startsWith("setting:")) return settingLabel(key.slice(8));
  if (key.startsWith("prompt:"))
    return PROMPT_LABELS[key.slice(7)] ?? `${key.slice(7)} 提示词`;
  return key;
}
