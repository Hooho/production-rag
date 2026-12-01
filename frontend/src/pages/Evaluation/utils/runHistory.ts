import type { EvalRunBrief } from "../../../types/api/evalRuns";
import { runModes } from "./evaluationModes";
import { settingLabel } from "../../../utils/runtimeSettings/settingMetadata";
import { formatPercent } from "./evalMetrics";

// 历次评测记录：选中两次查看逐项对比。
// 评测记录的「结果」列：每次最主要的那个数。调参检索看最终交给模型的命中率，生成看正确性，专项看通过数；
// 两种模式一起跑时两边各写一个。没跑完的显示「—」。
export function runResult(item: EvalRunBrief) {
  const summary = (item.summary ?? {}) as Record<
    string,
    number | null | undefined
  >;
  if (item.status !== "completed" || !item.summary) return "—";
  const modes = runModes(item);
  const both = modes.includes("fixed") && modes.includes("agent");
  if (item.kind === "special") {
    const passed = `${summary.passed ?? 0} / ${summary.count ?? 0}`;
    if (both)
      return `固定流程 ${passed} · Agent ${summary.agent_passed ?? 0} / ${summary.count ?? 0}`;
    return `${modes[0] === "agent" ? "Agent " : ""}通过 ${passed}`;
  }
  if (item.kind === "generation")
    return `正确性 ${formatPercent(summary.correctness)}`;
  if (item.kind === "retrieval") {
    const fixed = formatPercent(summary.recall_given ?? summary.recall_final);
    if (both)
      return `固定流程 ${fixed} · Agent ${formatPercent(summary.agent_recall)}`;
    return modes[0] === "agent"
      ? `Agent 命中 ${formatPercent(summary.agent_recall)}`
      : `命中 ${fixed}`;
  }
  return "—";
}

// 只比和检索、回答结果有关的参数：设置页里「检索」「分片」「回答」三组（app/runtime_config.py 的 group）。
// 对话记忆、安全检查、巡检、界面配色、服务超时这些和评测分数关系不大，改了也不提示。
const RESULT_SETTINGS = new Set([
  "rerank_min_score",
  "rerank_fallback_min_score",
  "rerank_excellent_score",
  "rerank_candidates",
  "return_limit",
  "parent_context",
  "parent_max_chars",
  "parent_radius",
  "rerank_enabled",
  "rrf_k",
  "chunk_context_max_tokens",
  "chunk_size",
  "chunk_overlap",
  "sufficiency_check",
  "intent_local",
  "contextual_retrieval",
  "agent_tool_budget",
  "agent_timeout",
  "agent_rerank_min_score",
  "agent_return_limit",
  "agent_excellent_score",
  "agent_parent_context",
]);

// 上一次「同一种」评测：调参评测要类型和题目范围都相同；专项要跑的是同一组专项（截断专项和 Agent 区分题不互相比）。
function sameSeries(run: EvalRunBrief, item: EvalRunBrief) {
  if (run.kind !== item.kind) return false;
  if (item.kind === "special") {
    const ids = (value: EvalRunBrief) =>
      (value.config.special?.suites ?? [])
        .map((suite) => suite.id)
        .sort()
        .join(",");
    return ids(run) === ids(item);
  }
  return run.config.split === item.config.split;
}

// 和上一次同一种评测比，参数改过哪些（和结果有关的设置页参数、改写提示词和模型、Agent 提示词和模型）；没改过返回空数组。
// 参数平时不怎么改，表格里不再每行列出参数，只在改过时提示。
export function settingsChanges(item: EvalRunBrief, runs: EvalRunBrief[]) {
  const index = runs.findIndex((run) => run.id === item.id);
  const previous = runs
    .slice(index + 1)
    .find(
      (run) =>
        sameSeries(run, item) &&
        run.status === "completed" &&
        run.config.settings,
    );
  if (!previous || !item.config.settings) return [];
  const changes: string[] = [];
  const before = previous.config.settings as Record<string, unknown>;
  const after = item.config.settings as Record<string, unknown>;
  for (const key of Object.keys(after)) {
    if (!RESULT_SETTINGS.has(key)) continue;
    if (
      key in before &&
      JSON.stringify(before[key]) !== JSON.stringify(after[key])
    )
      changes.push(
        `${settingLabel(key)} ${String(before[key])} → ${String(after[key])}`,
      );
  }
  const pairs: [string, unknown, unknown][] = [
    [
      "改写提示词",
      previous.config.flow?.intent_prompt,
      item.config.flow?.intent_prompt,
    ],
    ["改写模型", previous.config.flow?.model, item.config.flow?.model],
    [
      "Agent 提示词",
      previous.config.agent?.prompt_version,
      item.config.agent?.prompt_version,
    ],
    ["Agent 模型", previous.config.agent?.model, item.config.agent?.model],
  ];
  for (const [label, from, to] of pairs)
    if (from && to && from !== to)
      changes.push(`${label} ${String(from)} → ${String(to)}`);
  return changes;
}
