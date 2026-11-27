import { request } from "./request";

export type RuntimeSettingValue = boolean | number | string;
export type RuntimeSettingItem = {
  key: string;
  group: string;
  type: "float" | "int" | "bool" | "choice";
  default: RuntimeSettingValue;
  value: RuntimeSettingValue;
  source: "settings" | "default";
  advanced: boolean;
  min?: number;
  max?: number;
  choices?: string[];
  // 生效条件（app/runtime_config.py 的 REQUIRES）：都满足才起作用，否则设置页整项置灰并写原因。
  requires?: { key: string; equals: RuntimeSettingValue }[];
  // 放在哪张卡片里（RuntimeSettingsView.cards 的键）。
  card?: string;
};
export type RuntimeSettingChange = {
  key: string;
  before: RuntimeSettingValue;
  after: RuntimeSettingValue;
};
export type RuntimeSettingsView = {
  items: RuntimeSettingItem[];
  groups: Record<string, string>;
  pages?: Record<string, "rag" | "system">;
  // 卡片：几项合在一起显示，keys 是卡片里的顺序。
  cards?: Record<string, { title: string; keys: string[] }>;
  history: { at: string; by: string; changes: RuntimeSettingChange[] }[];
  cache_seconds: number;
  changed?: RuntimeSettingChange[];
};

export function getRuntimeSettings() {
  return request<RuntimeSettingsView>("/settings/runtime");
}

// changes 里值为 null 表示恢复默认（回到 .env 或代码默认值）。
export function saveRuntimeSettings(
  changes: Record<string, RuntimeSettingValue | null>,
) {
  return request<RuntimeSettingsView>("/settings/runtime", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ changes }),
  });
}

// ---- 业务数据 ----
