import { authorizedFetch } from "./auth";
import { request } from "./request";
import type { AgentRound, AgentSummary } from "./agent";
import type { FeedbackRecord } from "./feedback";
import type { ContextRelation } from "./retrievalTypes";

// 来源带上版本号、页码和标题路径，便于确认命中的是当前版本的哪个位置。
export type Source = {
  relevance?: number | null;
  id: string;
  title: string;
  text: string;
  score?: number;
  version?: number | null;
  page_start?: number | null;
  heading?: string | null;
};
export type TraceStep = {
  id: string;
  stage: string;
  title: string;
  status: "completed" | "running" | "pending" | "failed";
  detail: string;
  duration_ms?: number;
  // 从请求开始到这一步完成的累计时间；duration_ms 只是这一步自己的耗时。
  elapsed_ms?: number;
  result?: Record<string, unknown>;
  // result 的字段顺序。MySQL JSON 列会把对象的键重新排序，后端另存一份数组记录原来的顺序。
  field_order?: string[];
};
// 检索诊断：后端记录的每张排名表、每个候选的 RRF 贡献、重排概率和最终去向。

export type ChatResult = {
  answer: string;
  route: string;
  sources: Source[];
  // 放进上下文的图谱关系，回答里的 [G1] 据此点开；旧记录没有。
  relations?: ContextRelation[];
  steps: TraceStep[];
  trace_id: string;
  request_id: string;
  model_mode?: string;
  // Agent 模式（/agent/chat）的回答才有：mode = "agent"，agent 是统计摘要，每一轮的细节用 getAgentRun 读取。
  mode?: "agent";
  agent?: AgentSummary;
  // 用户对这次回答的反馈，来自 /history；新回答没有反馈。
  feedback?: FeedbackRecord | null;
};

export type ChatMode = "fixed" | "agent";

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

// 这个会话正在回答（或刚回答完）的问题。切页面、刷新之后用它接着看进度；没有就是 null。
export type LiveChatState = {
  request_id: string;
  question: string;
  mode: ChatMode;
  status: "running" | "done";
  started: string;
};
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
