import type { StackTagItem } from "../components/StackTag/StackTag";

// 模型字段（"MiniMax-M3（聊天大模型）；bge-small-zh（向量模型）"）拆成模型标签。
export function modelTags(value: unknown): StackTagItem[] {
  if (typeof value !== "string" || !value) return [];
  return value.split("；").map((part) => {
    const match = part.trim().match(/^(.+?)（(.+)）$/);
    const name = match ? match[1] : part.trim();
    const type = match ? match[2] : "";
    const variant = type.includes("向量")
      ? "embedding"
      : type.includes("重排")
        ? "rerank"
        : type.includes("小模型")
          ? "small"
          : "llm";
    return { kind: "model" as const, variant, label: name };
  });
}
