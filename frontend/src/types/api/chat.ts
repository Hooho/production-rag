import type { AgentSummary } from "./agent";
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

// 这个会话正在回答（或刚回答完）的问题。切页面、刷新之后用它接着看进度；没有就是 null。
export type LiveChatState = {
  request_id: string;
  question: string;
  mode: ChatMode;
  status: "running" | "done";
  started: string;
};
