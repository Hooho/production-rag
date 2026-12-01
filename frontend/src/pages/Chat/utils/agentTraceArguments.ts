import type { AgentToolCall } from "../../../types/api/agent";

export function parseArguments(text: string): unknown {
  try {
    return JSON.parse(text || "{}");
  } catch {
    return text;
  }
}

// 接口里 arguments 是 JSON 字符串；展示时解析成对象，和设计稿一样按编辑器的颜色格式化。
export function readableCalls(calls: AgentToolCall[]) {
  return calls.map((call) => ({
    id: call.id,
    type: call.type ?? "function",
    function: {
      name: call.function?.name,
      arguments: parseArguments(call.function?.arguments),
    },
  }));
}
