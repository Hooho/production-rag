export const LOST_LABELS: Record<string, { label: string; hint: string }> = {
  recall: {
    label: "未进候选池",
    hint: "计分项没进候选池：查检索词、分块或召回",
  },
  rerank: { label: "重排后掉出前列", hint: "重排把计分项排到了返回数量之外" },
  threshold: {
    label: "被阈值误杀",
    hint: "重排分数低于阈值被丢弃，阈值可能偏高",
  },
};
