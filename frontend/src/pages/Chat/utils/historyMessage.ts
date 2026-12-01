import type { ChatResult } from "../../../types/api/chat";
import type { HistoryRun } from "../../../types/api/chatSessions";

// 历史问答记录转成消息区用的格式。
export function historyMessage(item: HistoryRun): ChatResult {
  return {
    ...item.response,
    request_id: item.response.request_id || item.id,
    feedback: item.feedback,
  };
}
