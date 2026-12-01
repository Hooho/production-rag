import type { EvalRun } from "../../../types/api/evalRuns";
import type { EvalQuestion } from "../../../types/api/evalQuestions";

export function fixedParams(
  config: EvalRun["config"] & { search_label?: string },
  diagnostics?: EvalQuestion["diagnostics"],
) {
  const dc = diagnostics?.config;
  const methods = dc?.methods ?? config.methods;
  const parts = [
    methods?.length
      ? methods
          .map(
            (method) =>
              ({ dense: "向量检索", keyword: "关键词检索", graph: "图检索" })[
                method
              ] ?? method,
          )
          .join("＋")
      : (config.search_label ?? "混合检索"),
  ];
  if (dc?.source_selection_mode === "tokens") {
    parts.push(`原文预算 ${dc.source_token_budget ?? "未记录"} token`);
    if (dc.reranked === false) parts.push("不重排");
    else if (typeof dc.min_score === "number")
      parts.push(`阈值 ${dc.min_score.toFixed(2)}`);
    return parts;
  }
  if (config.pool_size) parts.push(`候选池 ${config.pool_size}`);
  if (config.return_limit) parts.push(`返回 ${config.return_limit} 段`);
  if (config.reranked === false) parts.push("不重排");
  else if (typeof config.min_score === "number")
    parts.push(`阈值 ${config.min_score.toFixed(2)}`);
  return parts;
}
