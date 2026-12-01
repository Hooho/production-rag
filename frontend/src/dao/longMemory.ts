import type { LongMemoryView } from "../types/api/longMemory";
import { request } from "./request";

export function getLongMemory() {
  return request<LongMemoryView>("/memory/long");
}

export function setLongMemoryEnabled(enabled: boolean) {
  return request<LongMemoryView>("/memory/long/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
}

export function deleteLongMemory(id: string) {
  return request<LongMemoryView>(
    `/memory/long/items/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export function clearLongMemory() {
  return request<LongMemoryView>("/memory/long/items", { method: "DELETE" });
}
