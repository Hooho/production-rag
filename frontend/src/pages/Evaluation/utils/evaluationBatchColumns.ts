import type { EvalMode } from "../../../types/api/evalAgentResults";
import type { EvalConfig, EvalParams } from "../../../types/api/evalRunConfig";
import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { EvalRun } from "../../../types/api/evalRuns";
import type { EvalSummary } from "../../../types/api/evalMetrics";
import { runModes } from "./evaluationModes";
import { fromSpecial } from "./specialQuestionResult";

// ---------- 批次报告：一次跑的几组配置一列一列并排（后端 app/evaluation/batch.py） ----------
// 和单次评测同一套报告：汇总卡片、按类型、逐题（展开看检索日志），只是两列（固定流程 | Agent）变成多列，
// 一列 = 一组配置里的一个模式，例如「配置 A · Agent」「配置 B · Agent」。每列的数字和单次报告里那一边算法完全一样。

export type BatchColumn = {
  key: string;
  title: string;
  mode: EvalMode;
  kind?: EvalRun["kind"];
  summary?: EvalSummary | null;
  config?: EvalConfig;
  // 这组配置单独指定的参数，卡片上标「自定义」。
  params?: EvalParams;
  // 题目按「专项编号:题目编号」（调参题就是题目编号）对齐，几组跑的题不完全一样时也能逐题对上。
  questions: Map<string, EvalQuestion>;
};

const MODE_NAMES: Record<EvalMode, string> = {
  fixed: "固定流程",
  agent: "Agent",
};

// 每组的完整结果拆成列：一组跑了几个模式就几列；还没跑完的组没有列。
// 专项里回答、多轮对话方式的结果不是检索对比，不放进来，点进那组的详情看。
export function batchColumns(
  arms: { id: string; label: string; run: EvalRun | null }[],
): BatchColumn[] {
  const columns: BatchColumn[] = [];
  for (const arm of arms) {
    const run = arm.run;
    if (!run) continue;
    if (run.kind === "special") {
      const sections = (run.special ?? []).filter(
        (section) => section.method === "retrieval",
      );
      const modes = Array.from(
        new Set<EvalMode>(
          sections.flatMap((section) => section.modes ?? ["fixed"]),
        ),
      );
      for (const mode of modes) {
        const questions = new Map<string, EvalQuestion>();
        let config: EvalConfig | undefined;
        for (const section of sections) {
          const sectionModes: EvalMode[] = section.modes ?? ["fixed"];
          if (!sectionModes.includes(mode)) continue;
          config ??= {
            ...section.run_config,
            agent: section.agent ?? section.run_config?.agent,
            search_label: section.search_mode_label,
          } as EvalConfig;
          section.questions.forEach((question, index) =>
            questions.set(
              `${section.suite_id}:${question.id}`,
              fromSpecial(question, sectionModes.includes("fixed"), index + 1),
            ),
          );
        }
        columns.push({
          key: `${arm.id}:${mode}`,
          title: `${arm.label} · ${MODE_NAMES[mode]}`,
          mode,
          config,
          params: run.params,
          questions,
        });
      }
    } else {
      for (const mode of runModes(run)) {
        const questions = new Map<string, EvalQuestion>();
        // 只跑 Agent 的调参评测，逐题没有固定流程的证据去向（evidence），补成空列表，和两边都跑时同一种格式。
        (run.questions ?? []).forEach((question, index) =>
          questions.set(question.id, {
            ...question,
            seq: question.seq ?? index + 1,
            evidence: question.evidence ?? [],
          }),
        );
        columns.push({
          key: `${arm.id}:${mode}`,
          title: `${arm.label} · ${run.kind === "generation" ? "生成评测 · " : ""}${MODE_NAMES[mode]}`,
          mode,
          kind: run.kind,
          summary: run.summary,
          config: run.config,
          params: run.params,
          questions,
        });
      }
    }
  }
  return columns;
}

// 这一列这道题跑了没有：固定流程看有没有阶段记录，Agent 看有没有 agent。
export function columnQuestion(column: BatchColumn, key: string) {
  const question = column.questions.get(key);
  if (!question) return undefined;
  if (column.mode === "fixed" ? !question.stages : !question.agent)
    return undefined;
  return question;
}

// 几列题目的并集，按第一次出现的顺序：先按第一列的顺序，后面几列多出来的题接在后面。
export function batchOrder(columns: BatchColumn[]) {
  const order: string[] = [];
  for (const column of columns)
    for (const key of column.questions.keys())
      if (!order.includes(key)) order.push(key);
  return order;
}

export function batchColumnColor(columns: BatchColumn[]) {
  const configIds = [
    ...new Set(columns.map((column) => column.key.split(":")[0])),
  ];
  return (column: BatchColumn) =>
    `batch-color-${configIds.indexOf(column.key.split(":")[0]) % 4}`;
}
