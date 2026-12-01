import type { HistoryRun, ChatSessionSummary } from "../types/api/chatSessions";
import { request } from "./request";

export function createSession(): Promise<{ session_id: string }> {
  return request("/sessions", { method: "POST" });
}

// 读取指定会话，确认浏览器保存的会话仍属于当前用户。
// 分页读取一个会话的问答记录：不传 before 取最近 10 条；往上翻时传已显示的最早一条的 id，取它之前的 10 条。
export function getSessionHistory(sessionId: string, before?: string) {
  const query = before ? `?before=${encodeURIComponent(before)}` : "";
  return request<{ messages: HistoryRun[]; has_more: boolean; total: number }>(
    `/sessions/${sessionId}${query}`,
    {},
  );
}

export function listChatSessions() {
  return request<{ sessions: ChatSessionSummary[] }>("/sessions");
}

// 删除自己的一个会话：问答记录、反馈、会话记忆一起删掉；正在回答的会话返回 409。
export function deleteSession(sessionId: string) {
  return request<{ session_id: string }>(`/sessions/${sessionId}`, {
    method: "DELETE",
  });
}

// 读取当前用户最近保存的问答记录，刷新页面后恢复对话列表。
export function listHistory() {
  return request<{ messages: HistoryRun[] }>("/history");
}
