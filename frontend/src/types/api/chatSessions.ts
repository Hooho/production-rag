import type { ChatResult } from "./chat";
import type { FeedbackRecord } from "./feedback";

export type HistoryRun = {
  id: string;
  session_id: string;
  question: string;
  response: ChatResult;
  created: string;
  feedback?: FeedbackRecord | null;
};

// 历史对话列表：每个会话一行，按最后提问时间倒序。
export type ChatSessionSummary = {
  session_id: string;
  title: string;
  count: number;
  updated: string;
  route?: string | null;
};
