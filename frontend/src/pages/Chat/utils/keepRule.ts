// 压缩后保留原文的规则。现在按 Token 保留（整轮问答）；改版前的记录只有保留条数。
export function keepRule(tokens: unknown, messages: unknown) {
  if (typeof tokens === "number")
    return `只保留最近不超过 ${tokens} Token 的整轮问答原文`;
  if (typeof messages === "number") return `只保留最近 ${messages} 条消息原文`;
  return "";
}
