import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalMaterial } from "../../../../types/api/evalRetrievalResults";
import { formatDuration as formatMs } from "../../../../utils/format";
import { agentMaterial, fixedMaterial } from "../evaluationMaterial";
import { avg, number } from "../evaluationNumbers";
import type { summarizeModeCounts } from "./summarizeModeCounts";
import type { ModeRow, PickModes } from "../../types/modeSummary";

export function processRows(
  questions: EvalQuestion[],
  counts: ReturnType<typeof summarizeModeCounts>,
  hasAgent: boolean,
  pick: PickModes,
) {
  const { fixed, agent } = counts;
  const rows: ModeRow[] = [];
  const flowLatency = avg(
    questions
      .filter((question) => question.stages)
      .map((question) => question.flow_latency_ms ?? question.latency_ms),
  );
  const agentRuns = questions
    .filter((question) => question.agent)
    .map((question) => question.agent!);
  const fixedCount = questions.filter((question) => question.stages).length;
  // 交给模型的资料：固定流程是最后留下的那几段，Agent 是资料池里全部（每次检索留下的累加）。
  const averageMaterial = (items: (EvalMaterial | null)[]) => {
    const known = items.filter((item): item is EvalMaterial => item !== null);
    return known.length
      ? {
          count: avg(known.map((item) => item.count))!,
          chars: avg(known.map((item) => item.chars))!,
          tokens: avg(known.map((item) => item.tokens))!,
        }
      : null;
  };
  const fixedGiven = averageMaterial(
    questions.filter((question) => question.stages).map(fixedMaterial),
  );
  const agentGiven = averageMaterial(
    questions.filter((question) => question.agent).map(agentMaterial),
  );
  const materialCell = (
    value: ReturnType<typeof averageMaterial>,
    note: string,
  ) =>
    value
      ? {
          value: `平均 ${number(value.count)} 段 · 约 ${Math.round(value.tokens).toLocaleString()} token`,
          note: `约 ${Math.round(value.chars).toLocaleString()} 字；${note}`,
        }
      : { value: "—", note: "这次评测没记录，重跑后才有" };
  rows.push({
    group: "process",
    label: "资料量",
    ...pick(
      materialCell(fixedGiven, "交给模型的是最后留下的那几段"),
      materialCell(agentGiven, "交给模型的是资料池里全部，每次检索留下的累加"),
    ),
  });
  rows.push({
    group: "process",
    label: "检索",
    ...pick(
      {
        value: `平均 ${number(fixedCount ? 1 + fixed.retried / fixedCount : null)} 次`,
        note: `补充检索 ${fixed.retried} 题${fixed.cleared ? ` · 被清空 ${fixed.cleared} 题` : ""}`,
      },
      {
        value: `平均 ${number(avg(agentRuns.map((item) => item.searches)))} 次`,
        note: agent.searches
          ? `无新增 ${agent.wasted} 次，占 ${Math.round((agent.wasted / agent.searches) * 100)}%`
          : undefined,
      },
    ),
  });
  if (hasAgent)
    rows.push({
      group: "process",
      label: "轮数",
      ...pick(
        { value: "—", note: "固定流程没有轮次" },
        {
          value: `平均 ${number(avg(agentRuns.map((item) => item.rounds)))} 轮`,
          note: `强制回答 ${agent.forced} 题`,
        },
      ),
    });
  rows.push({
    group: "process",
    label: "耗时",
    ...pick(
      {
        value: `平均 ${formatMs(flowLatency)}`,
        note: "改写 + 检索 + 充分性判断，不含写回答",
      },
      agentRuns.some((item) => item.search_ms !== undefined)
        ? {
            value: `平均 ${formatMs(avg(agentRuns.map((item) => item.search_ms ?? 0)))}`,
            note: `只算检索；写回答另需 ${formatMs(avg(agentRuns.map((item) => item.answer_ms ?? 0)))}，合计 ${formatMs(avg(agentRuns.map((item) => item.latency_ms)))}`,
          }
        : {
            value: `平均 ${formatMs(avg(agentRuns.map((item) => item.latency_ms)))}`,
            note: "含写回答（旧记录分不开）",
          },
    ),
  });
  if (hasAgent)
    rows.push({
      group: "process",
      label: "输入 token",
      ...pick(
        { value: "—", note: "没记录" },
        {
          value: `平均 ${number(avg(agentRuns.map((item) => item.prompt_tokens)), 0)}`,
        },
      ),
    });
  return rows;
}
