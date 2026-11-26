type EvalKind = "retrieval" | "generation" | "memory" | "special";
export const KIND_LABELS: Record<EvalKind, string> = {
  retrieval: "检索",
  generation: "生成",
  memory: "多轮对话",
  special: "专项",
};

export function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("zh-CN", { hour12: false });
}
