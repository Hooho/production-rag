import type { ChatResult } from "../../../types/api/chat";

// 只展开最后一条消息，避免进入历史会话时同时展开大量内容。
export function collapsedStateForLast(messages: ChatResult[]) {
  const collapsed: Record<string, boolean> = {};
  const lastIndex = messages.length - 1;
  messages.forEach((message, index) => {
    const requestId = message.request_id || `message-${index}`;
    collapsed[requestId] = index !== lastIndex;
  });
  return collapsed;
}
