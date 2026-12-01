import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { bandsText, formatPoints, summarizeScores } from "../score";
import { fixedHits, fixedRelationHits } from "../evaluationEvidenceHits";
import { ratio } from "../evaluationNumbers";
import type { summarizeModeCounts } from "./summarizeModeCounts";
import type { ModeRow, PickModes } from "../../types/modeSummary";

export function resultRows(
  questions: EvalQuestion[],
  counts: ReturnType<typeof summarizeModeCounts>,
  hasFixed: boolean,
  hasAgent: boolean,
  pick: PickModes,
) {
  const { answerable, unanswerable, evidenceTotal, fixed, agent } = counts;
  const rows: ModeRow[] = [];
  const both = hasFixed && hasAgent;
  // 两边都跑时，通过数、计分项命中多的一边打 ✓。
  const best = (key: string, side: "fixed" | "agent") =>
    both &&
    (side === "fixed" ? fixed[key] > agent[key] : agent[key] > fixed[key]);
  // 得分：每题满分 100，没拿全最高 90，一条没找到按计分项条数扣分；下面一行是分档计数。
  const fixedScore = summarizeScores(
    questions
      .filter((question) => question.stages)
      .map((question) => [
        question.answerable,
        question.answerable ? fixedHits(question) : 0,
        question.evidence_count,
        question.cleared ? 0 : question.returned,
      ]),
  );
  const agentScore = summarizeScores(
    questions
      .filter(
        (question) => question.agent && question.agent.status === "completed",
      )
      .map((question) => [
        question.answerable,
        question.agent!.evidence.filter((item) => item.found).length,
        question.agent!.evidence.length || question.evidence_count,
        question.agent!.returned,
      ]),
  );
  const scoreBest = (side: "fixed" | "agent") =>
    both &&
    fixedScore.score !== null &&
    agentScore.score !== null &&
    (side === "fixed"
      ? fixedScore.score > agentScore.score
      : agentScore.score > fixedScore.score);
  rows.push({
    group: "result",
    label: "得分",
    ...pick(
      {
        value: formatPoints(fixedScore.score),
        note: bandsText(fixedScore.bands),
        best: scoreBest("fixed"),
      },
      {
        value: formatPoints(agentScore.score),
        note: bandsText(agentScore.bands),
        best: scoreBest("agent"),
      },
    ),
  });
  rows.push({
    group: "result",
    label: "通过",
    ...pick(
      {
        value: `${fixed.passed} / ${fixed.count}`,
        note: "计分项全拿到的题",
        best: best("passed", "fixed"),
      },
      {
        value: `${agent.passed} / ${agent.count}`,
        note: agent.failed
          ? `计分项全拿到的题 · 运行失败 ${agent.failed} 题`
          : "计分项全拿到的题",
        best: best("passed", "agent"),
      },
    ),
  });
  rows.push({
    group: "result",
    label: "计分项命中",
    ...pick(
      {
        value: ratio(fixed.hits, evidenceTotal),
        note: "最后交给模型的资料里有的计分项",
        best: best("hits", "fixed"),
      },
      {
        value: ratio(agent.hits, evidenceTotal),
        note: "Agent 拿到的资料里有的计分项",
        best: best("hits", "agent"),
      },
    ),
  });
  // 每个计分项是检索命中那一片里拿到的，还是父块扩展拼进来的（via）：加扩展命中统计之前跑的评测没有记，显示「—」而不是 0。
  const fixedVia = answerable.some(
    (question) =>
      (question.ext_hits !== undefined && question.ext_hits !== null) ||
      question.evidence.some(
        (item) => item.via !== undefined && item.via !== null,
      ),
  );
  const agentVia = answerable.some((question) =>
    (question.agent?.evidence ?? []).some(
      (item) => item.via !== undefined && item.via !== null,
    ),
  );
  const noVia = {
    value: "—",
    note: "这次评测没记录（加扩展命中统计之前跑的），重跑后才有",
  };
  // 检索命中：计分项命中里去掉靠扩展（和读前后文）拿到的，只算检索本身命中的；没有 via 记录的旧评测显示「—」。
  rows.push({
    group: "result",
    label: "检索命中",
    ...pick(
      fixedVia
        ? {
            value: ratio(fixed.direct, evidenceTotal),
            note: "不算父块扩展，检索本身命中的计分项",
            best: best("direct", "fixed"),
          }
        : noVia,
      agentVia
        ? {
            value: ratio(agent.direct, evidenceTotal),
            note: "不算父块扩展和读前后文，检索本身命中的计分项",
            best: best("direct", "agent"),
          }
        : noVia,
    ),
  });
  if (hasFixed)
    rows.push({
      group: "result",
      label: "关系命中",
      ...pick(
        {
          value: ratio(
            answerable.reduce(
              (sum, question) => sum + fixedRelationHits(question),
              0,
            ),
            evidenceTotal,
          ),
          note: "目标分片未返回，仅对应关系进入上下文",
        },
        // Agent 不记关系命中（后端只在固定流程统计），不是「没记录」。
        { value: "—", note: "Agent 模式不统计关系命中" },
      ),
    });
  rows.push({
    group: "result",
    label: "扩展命中",
    ...pick(
      fixedVia
        ? {
            value: ratio(fixed.ext, evidenceTotal),
            note: "只在父块扩展的分片里",
          }
        : noVia,
      agentVia
        ? {
            value: ratio(agent.ext, evidenceTotal),
            note: agent.context
              ? `只在父块扩展的分片里 · 读前后文 ${agent.context} 条`
              : "只在父块扩展的分片里",
          }
        : noVia,
    ),
  });
  if (unanswerable.length) {
    rows.push({
      group: "result",
      label: "误杀",
      ...pick(
        {
          value: `${fixed.rejected} 题`,
          note: `${fixed.count} 道有答案的题一段资料都没拿到`,
        },
        {
          value: `${agent.rejected} 题`,
          note: `${agent.count} 道有答案的题一段资料都没拿到`,
        },
      ),
    });
    rows.push({
      group: "result",
      label: "漏放",
      ...pick(
        {
          value: `${fixed.accepted} 题`,
          note: `${unanswerable.length} 道没答案的题还拿到了资料`,
        },
        {
          value: `${agent.accepted} 题`,
          note: `${unanswerable.length} 道没答案的题还拿到了资料`,
        },
      ),
    });
  }
  return rows;
}
