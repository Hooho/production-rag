import type {
  MemorySessionList,
  MemorySessionDetail,
} from "../types/api/sessionMemory";
import { request } from "./request";

export function listMemorySessions() {
  return request<MemorySessionList>("/memory/sessions");
}

export function getMemorySession(sessionId: string) {
  return request<MemorySessionDetail>(
    `/memory/sessions/${encodeURIComponent(sessionId)}`,
  );
}
