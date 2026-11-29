import type {
  RuntimeSettingValue,
  RuntimeSettingsView,
} from "../types/api/runtimeSettings";
import { request } from "./request";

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
