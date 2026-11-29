import type {
  TraceStep,
  ChatResult,
  ChatMode,
  LiveChatState,
} from "../types/api/chat";
import { authorizedFetch } from "./auth";
import { request } from "./request";
import type { AgentRound } from "../types/api/agent";

export function sendChat(payload: {
  session_id: string;
  request_id: string;
  question: string;
}) {
  return request<ChatResult>("/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// 读取后端 SSE 阶段事件和回答文字片段，返回最终的完整问答结果。
// mode = "agent" 时走 Agent 模式（/agent/chat/stream）：多一种 round 事件，每轮结束时推送这一轮的完整记录。
export async function sendChatStream(
  payload: { session_id: string; request_id: string; question: string },
  onStep: (step: TraceStep) => void,
  onToken: (text: string) => void,
  mode: ChatMode = "fixed",
  onRound?: (round: AgentRound) => void,
): Promise<ChatResult> {
  const response = await authorizedFetch(
    mode === "agent" ? "/agent/chat/stream" : "/chat/stream",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  return readChatEvents(response, onStep, onToken, onRound);
}

export function getChatLive(sessionId: string) {
  return request<{ live: LiveChatState | null }>(
    `/chat/live?session_id=${encodeURIComponent(sessionId)}`,
  );
}

// 重放一次回答的全部进度事件，再接着收新的，直到完成。和 sendChatStream 收到的事件一样，返回最终结果。
export async function resumeChatStream(
  requestId: string,
  onStep: (step: TraceStep) => void,
  onToken: (text: string) => void,
  onRound?: (round: AgentRound) => void,
): Promise<ChatResult> {
  const response = await authorizedFetch(
    `/chat/live/${encodeURIComponent(requestId)}/events`,
  );
  return readChatEvents(response, onStep, onToken, onRound);
}

async function readChatEvents(
  response: Response,
  onStep: (step: TraceStep) => void,
  onToken: (text: string) => void,
  onRound?: (round: AgentRound) => void,
): Promise<ChatResult> {
  if (!response.ok || !response.body) {
    const body = await response
      .json()
      .catch(() => ({ detail: response.statusText }));
    throw new Error(body.detail || `请求失败：${response.status}`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let complete: ChatResult | null = null;

  function handle(block: string) {
    const event = block.match(/^event: (.+)$/m)?.[1];
    const data = block.match(/^data: (.+)$/m)?.[1];
    if (!event || !data) return;
    const value = JSON.parse(data) as
      | TraceStep
      | ChatResult
      | { detail?: string }
      | { text: string };
    if (event === "step") onStep(value as TraceStep);
    // 后端逐段推送回答文字，原来要等 complete 才能看到整段回答。
    if (event === "token") onToken((value as { text: string }).text);
    if (event === "round" && onRound) onRound(value as unknown as AgentRound);
    if (event === "error")
      throw new Error((value as { detail?: string }).detail || "请求失败");
    if (event === "complete") complete = value as ChatResult;
  }

  while (true) {
    // 连接中途断开时浏览器只给出 "network error"，看不出发生了什么，换成可以理解的提示。
    let result: ReadableStreamReadResult<Uint8Array>;
    try {
      result = await reader.read();
    } catch {
      throw new ConnectionLost();
    }
    buffer += decoder.decode(result.value ?? new Uint8Array(), {
      stream: !result.done,
    });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) handle(block);
    if (result.done) break;
  }
  if (!complete) throw new ConnectionLost("服务未返回完整结果");
  return complete;
}

// 连接中途断开（网络波动、切到后台被浏览器掐断）。后端可能还在回答，调用方可以改用 resumeChatStream 接着看。
export class ConnectionLost extends Error {
  constructor(
    message = "与服务器的连接中断（服务重启或网络波动），请稍后重试",
  ) {
    super(message);
  }
}
