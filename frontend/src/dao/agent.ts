import type { AgentRun } from "../types/api/agent";
import { request } from "./request";

// 读取一次 Agent 问答的每一轮（会话历史里只有摘要）。只能读自己的。
export function getAgentRun(requestId: string) {
  return request<AgentRun>(`/agent/runs/${requestId}`);
}
