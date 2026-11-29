import { huePicker } from "../../../../utils/hues";
import type { AgentMessage } from "../../../../types/api/agent";

const ROLE_LABELS: Record<string, string> = {
  system: "系统提示词",
  user: "用户消息",
  assistant: "模型上一轮的输出",
  tool: "工具返回",
};

// 工具返回消息里只有 tool_call_id，按同一组里模型的 tool_calls 找回工具名。
export function toolNameOf(messages: AgentMessage[], message: AgentMessage) {
  for (const item of messages)
    for (const call of item.tool_calls ?? [])
      if (call.id === message.tool_call_id) return call.function?.name;
  return undefined;
}

export function messageText(message: AgentMessage) {
  return typeof message.content === "string" ? message.content : "";
}

// group / kind：这条消息第一次出现时属于哪一组、哪一类，后面轮次的“和之前一样”列表按组合并、按类上色。
export type Placed = {
  message: AgentMessage;
  round: number;
  index: number;
  name: string;
  group: string;
  kind: GroupKind;
};
export type GroupKind =
  | "system"
  | "memory"
  | "question"
  | "model"
  | "tool"
  | "prompt"
  | "loop";
// loop：本次问答前面几轮 Agent 循环留下的消息（模型的工具调用决策 + 工具返回结果，或模型的回答 + 程序追加的提示），
// 整组算作循环历史，和“历史问答”（之前的提问）区分开。
export const KIND_TEXT: Record<GroupKind, string> = {
  system: "系统",
  memory: "记忆",
  question: "问题",
  model: "模型输出",
  tool: "工具",
  prompt: "程序提示",
  loop: "循环历史",
};
// 消息类型的颜色：分类色，按上面的顺序固定取色（hues.ts）。
export const kindHue = huePicker(Object.keys(KIND_TEXT));
// 模型调用叫“第 N 轮”；带上的之前的提问按离本轮多远命名（上一次提问、前 2 次提问……），
// 不写成 1、2、3：带上的只是最近几次（更早的已压进摘要），编号容易被当成会话里的第几次提问。
export function earlierLabel(number: number, total: number) {
  const distance = total - number;
  return distance === 1 ? "上一次提问" : `前 ${distance} 次提问`;
}
// pairs：记忆这一组里每一次历史问答（问题、回答）的下标，分别再圈一个小框。
type MemorySection = { title: string; text: string };
type MessageGroup = {
  label: string;
  note: string;
  items: number[];
  kind?: GroupKind;
  names?: string[];
  pairs?: number[][];
  // 从本轮用户消息开头的 <memory> 里拆出来单独显示的部分（长期记忆、对话摘要、最近订单），question 是去掉记忆后的问题。
  sections?: MemorySection[];
  question?: string;
  virtual?: boolean;
};

// 拆开本轮用户消息：<memory> 里按“## 标题”分段，后面“本轮问题：”之后是用户的原话。没有 <memory> 时整条就是问题。
export function splitMemory(text: string): {
  sections: MemorySection[];
  question: string;
} {
  const match = text.match(/^<memory>\n([\s\S]*?)\n?<\/memory>\n?([\s\S]*)$/);
  if (!match) return { sections: [], question: text };
  const sections = match[1]
    .split(/^## /m)
    .filter((part) => part.trim())
    .map((part) => {
      const [title, ...rest] = part.split("\n");
      return { title: title.trim(), text: rest.join("\n").trim() };
    });
  return { sections, question: match[2].replace(/^本轮问题：/, "").trim() };
}

// 把本轮新增的消息按“属于哪一次问答 / 哪一轮”分组，每组用一个框圈起来：
// 系统提示词、记忆（最近几轮问答，每轮一个小框）、本轮问题；后面的轮次是上一轮模型的工具调用 + 工具返回、
// 或者上一轮的回答 + 程序追加的提示（引用检查的修改提示、强制回答的提示）。
export function groupMessages(
  messages: AgentMessage[],
  roundNo: number,
): MessageGroup[] {
  const groups: MessageGroup[] = [];
  let index = 0;
  while (index < messages.length) {
    const message = messages[index];
    const next = messages[index + 1];
    if (message.role === "system") {
      groups.push({
        label: "系统提示词",
        note: "工作方式、规则、今天日期",
        items: [index],
        kind: "system",
      });
      index += 1;
    } else if (
      message.role === "user" &&
      next?.role === "assistant" &&
      !next.tool_calls?.length &&
      roundNo === 1
    ) {
      // 第 1 轮里本轮问题之前的问答都是记忆：读取记忆这一步从 Checkpointer 取出的压缩后保留的原文，写成真实的 user / assistant 消息。
      let memory = groups.find((group) => group.pairs);
      if (!memory) {
        memory = {
          label: "本对话记忆",
          note: "这个会话里的短期记忆",
          items: [],
          pairs: [],
          kind: "memory",
        };
        groups.push(memory);
      }
      memory.items.push(index, index + 1);
      memory.pairs!.push([index, index + 1]);
      index += 2;
    } else if (message.role === "assistant" && message.tool_calls?.length) {
      const items = [index];
      index += 1;
      while (index < messages.length && messages[index].role === "tool")
        items.push(index++);
      groups.push({
        label: `第 ${roundNo - 1} 轮 Agent 调用详情：模型调用工具决策 + 工具返回结果`,
        note: "上一轮的输出和程序放回的结果",
        items,
        kind: "loop",
      });
    } else if (message.role === "assistant") {
      const items = next?.role === "user" ? [index, index + 1] : [index];
      groups.push({
        label: `第 ${roundNo - 1} 轮 Agent 调用详情：模型的回答${items.length > 1 ? " + 程序追加的提示" : ""}`,
        note: "上一轮没有调用工具，程序检查后要求它继续",
        items,
        kind: "loop",
        names: ["模型上一轮的回答", "程序追加的提示"],
      });
      index += items.length;
    } else {
      if (roundNo === 1) {
        // 本轮用户消息开头的 <memory>：长期记忆单独成组；对话摘要、最近订单属于本对话记忆，放进那一组。
        const { sections, question } = splitMemory(messageText(message));
        const longTerm = sections.filter(
          (section) => section.title === "用户偏好",
        );
        const session = sections.filter(
          (section) => section.title !== "用户偏好",
        );
        if (longTerm.length) {
          // 长期记忆排在本对话记忆前面：先是跨会话的，再是这个会话的。
          const at = groups.findIndex((group) => group.pairs);
          groups.splice(at < 0 ? groups.length : at, 0, {
            label: "长期记忆",
            note: "跨会话记住的用户偏好、身份（LangGraph Store），实际放在本轮用户消息开头的 <memory> 里",
            items: [],
            sections: longTerm,
            virtual: true,
          });
        }
        if (session.length) {
          let memory = groups.find((group) => group.pairs);
          if (!memory) {
            memory = {
              label: "本对话记忆",
              note: "这个会话里的短期记忆",
              items: [],
              pairs: [],
              kind: "memory",
            };
            groups.push(memory);
          }
          memory.sections = session;
        }
        groups.push({
          label: "本轮问题",
          note: "用户这次的问题",
          items: [index],
          names: ["本轮问题"],
          question,
          kind: "question",
        });
      } else {
        groups.push({
          label: "程序追加的提示",
          note: "引用检查或预算、超时后程序发给模型的话",
          items: [index],
          names: ["程序追加的提示"],
          kind: "prompt",
        });
      }
      index += 1;
    }
  }
  return groups;
}

// 每条消息在页面上的中文名字，后面轮次的“和之前完全一样”列表用它，不再显示 system / user 这些角色名。
export function messageNames(messages: AgentMessage[], roundNo: number) {
  const names: string[] = messages.map(
    (message) => ROLE_LABELS[message.role] ?? message.role,
  );
  const groups: { label: string; kind: GroupKind }[] = messages.map(() => ({
    label: "",
    kind: "model",
  }));
  for (const group of groupMessages(messages, roundNo)) {
    const label = group.pairs
      ? `本对话记忆 · 最近 ${group.pairs.length} 次提问`
      : group.label;
    group.items.forEach((index) => {
      groups[index] = { label, kind: group.kind ?? "model" };
    });
    if (group.pairs)
      group.pairs.forEach((pair, number) => {
        names[pair[0]] = `${earlierLabel(number, group.pairs!.length)}的问题`;
        names[pair[1]] = `${earlierLabel(number, group.pairs!.length)}的回答`;
      });
    else if (!group.virtual)
      group.items.forEach((index, position) => {
        const message = messages[index];
        names[index] =
          group.names?.[position] ??
          (message.role === "tool"
            ? `工具返回（${message.tool_call_id ?? ""}）`
            : message.role === "assistant"
              ? "模型调用工具决策"
              : group.label);
      });
  }
  return { names, groups };
}
