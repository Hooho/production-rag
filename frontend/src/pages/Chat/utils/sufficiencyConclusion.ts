// 充分性判断的最终处理：拒答、部分回答还是照常回答。
export function sufficiencyConclusion(result: Record<string, unknown>) {
  if (result.refused) return "资料不足，拒答";
  if (result.verdict === "partial") return "资料只能回答一部分，照常回答";
  return "资料充分，照常回答";
}
