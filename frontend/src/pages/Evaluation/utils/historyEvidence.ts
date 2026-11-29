import type { EvalHistoryMetrics } from "../../../types/api/evalMetrics";
import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { EvalRun, EvalRunBrief } from "../../../types/api/evalRuns";
import { formatPercent } from "./evalMetrics";

type HistoryEvidenceStats = {
  answerableQuestions: number;
  unanswerableQuestions: number;
  evidenceTotal: number;
  poolChunks: number;
  poolHits: number;
  topTotal: number;
  topChunks: number;
  topHits: number;
  finalRemaining: number;
  finalAnswerableChunks: number;
  finalHits: number;
  falseRejectQuestions: number;
  falseAcceptQuestions: number;
  givenHits?: number | null;
  agentHits?: number | null;
  clearedQuestions?: number | null;
  extHits?: number | null;
};

// 从完整评测逐题结果统计真实计分项数量，说明文字与页面上的汇总百分比使用同一批数据。
function historyStageHits(
  question: EvalQuestion,
  stage: "pool" | "top" | "final",
) {
  if (!question.answerable || !question.evidence_count) return 0;
  return Math.round(
    (question.stages[stage].recall ?? 0) * question.evidence_count,
  );
}

// 汇总历史记录中实际命中的计分项和剩余 chunk，避免用固定示例解释不同评测。
export function summarizeHistoryEvidence(
  run: EvalRun,
): HistoryEvidenceStats | null {
  if (!run.questions) return null;
  const answerable = run.questions.filter((question) => question.answerable);
  const unanswerable = run.questions.filter((question) => !question.answerable);
  const returnLimit = run.config.return_limit ?? 6;
  let evidenceTotal = 0;
  let poolChunks = 0;
  let poolHits = 0;
  let topTotal = 0;
  let topChunks = 0;
  let topHits = 0;
  let finalRemaining = 0;
  let finalAnswerableChunks = 0;
  let finalHits = 0;
  for (const question of run.questions) {
    const poolSize = question.pool?.length ?? run.config.pool_size ?? 0;
    topTotal += Math.min(poolSize, returnLimit);
    finalRemaining += question.returned;
    if (question.answerable) {
      evidenceTotal += question.evidence_count;
      poolChunks += poolSize;
      poolHits += historyStageHits(question, "pool");
      topChunks += Math.min(poolSize, returnLimit);
      topHits += historyStageHits(question, "top");
      finalAnswerableChunks += question.returned;
      finalHits += historyStageHits(question, "final");
    }
  }
  return {
    answerableQuestions: answerable.length,
    unanswerableQuestions: unanswerable.length,
    evidenceTotal,
    poolChunks,
    poolHits,
    topTotal,
    topChunks,
    topHits,
    finalRemaining,
    finalAnswerableChunks,
    finalHits,
    falseRejectQuestions: answerable.filter(
      (question) => question.returned === 0,
    ).length,
    falseAcceptQuestions: unanswerable.filter(
      (question) => question.returned > 0,
    ).length,
    givenHits: answerable.some(
      (question) =>
        question.given_recall !== undefined && question.given_recall !== null,
    )
      ? answerable.reduce(
          (sum, question) =>
            sum +
            (question.given_hits ??
              Math.round(
                (question.given_recall ?? 0) * question.evidence_count,
              )),
          0,
        )
      : null,
    extHits: answerable.some(
      (question) =>
        question.ext_hits !== undefined && question.ext_hits !== null,
    )
      ? answerable.reduce((sum, question) => sum + (question.ext_hits ?? 0), 0)
      : null,
    agentHits: answerable.some((question) => question.agent)
      ? answerable.reduce(
          (sum, question) =>
            sum +
            (question.agent?.evidence ?? []).filter((item) => item.found)
              .length,
          0,
        )
      : null,
    clearedQuestions: answerable.some(
      (question) => question.cleared !== undefined,
    )
      ? answerable.filter((question) => question.cleared).length
      : null,
  };
}

// 指标卡片下面的一句说明：统一写成「共 N 个计分项，有 X 条……」「N 道……题，有 X 道……」，分母、分子、条件都写清楚。
// 评测记录展开的卡片和详情页总览的卡片共用。没有逐题统计（旧记录）时返回 null，调用方退回通用说明。
export function metricSentence(
  key: string,
  stats: HistoryEvidenceStats | null,
  config: EvalRunBrief["config"],
) {
  if (key.startsWith("mrr"))
    return "1 = 每题第 1 段就是计分项，0.5 ≈ 平均排第 2";
  if (!stats) return null;
  const evidence = `共 ${stats.evidenceTotal} 个计分项`;
  switch (key) {
    case "recall_given":
      return stats.givenHits === null || stats.givenHits === undefined
        ? null
        : `${evidence}，最后交给大模型的资料里有 ${stats.givenHits} 条`;
    case "agent_recall":
      return stats.agentHits === null || stats.agentHits === undefined
        ? null
        : `${evidence}，Agent 找到的资料里有 ${stats.agentHits} 条`;
    case "ext_hit_rate": {
      if (
        stats.extHits === null ||
        stats.extHits === undefined ||
        stats.givenHits === null ||
        stats.givenHits === undefined
      )
        return null;
      const without = stats.evidenceTotal
        ? formatPercent((stats.givenHits - stats.extHits) / stats.evidenceTotal)
        : "—";
      return `拿到的 ${stats.givenHits} 个计分项里，有 ${stats.extHits} 条在扩展的分片里；不扩展的话命中率 ${without}`;
    }
    case "recall_direct": {
      if (
        stats.extHits === null ||
        stats.extHits === undefined ||
        stats.givenHits === null ||
        stats.givenHits === undefined
      )
        return null;
      return `${evidence}，有 ${stats.givenHits - stats.extHits} 条是检索本身命中的（拿到的 ${stats.givenHits} 条里去掉 ${stats.extHits} 条扩展的）`;
    }
    case "wrong_clear_rate":
      return stats.clearedQuestions === null ||
        stats.clearedQuestions === undefined
        ? null
        : `${stats.answerableQuestions} 道有答案的题，有 ${stats.clearedQuestions} 道被判资料不足、清空了`;
    case "recall_pool":
      return `${evidence}，有 ${stats.poolHits} 条进了候选池（每题前 ${config.pool_size ?? "—"} 段）`;
    case "recall_top":
      return `${evidence}，有 ${stats.topHits} 条排进了重排后的前 ${config.return_limit ?? 6} 段`;
    case "recall_final":
      return `${evidence}，有 ${stats.finalHits} 条过了阈值（过滤后一共剩 ${stats.finalRemaining} 段）`;
    case "false_reject_rate":
      return `${stats.answerableQuestions} 道有答案的题，有 ${stats.falseRejectQuestions} 道一段资料都没拿到`;
    case "false_accept_rate":
      return `${stats.unanswerableQuestions} 道没答案的题，有 ${stats.falseAcceptQuestions} 道还拿到了资料`;
    default:
      return null;
  }
}

// 列表接口返回蛇形命名，详情页沿用原有驼峰命名；这里集中转换，历史页不需要再拉取详情。
export function historyEvidenceStats(
  metrics: EvalHistoryMetrics | null | undefined,
): HistoryEvidenceStats | null {
  if (!metrics) return null;
  return {
    answerableQuestions: metrics.answerable_questions,
    unanswerableQuestions: metrics.unanswerable_questions,
    evidenceTotal: metrics.evidence_total,
    poolChunks: metrics.pool_chunks,
    poolHits: metrics.pool_hits,
    topTotal: metrics.top_total,
    topChunks: metrics.top_chunks,
    topHits: metrics.top_hits,
    finalRemaining: metrics.final_remaining,
    finalAnswerableChunks: metrics.final_answerable_chunks,
    finalHits: metrics.final_hits,
    falseRejectQuestions: metrics.false_reject_questions,
    falseAcceptQuestions: metrics.false_accept_questions,
    givenHits: metrics.given_hits,
    agentHits: metrics.agent_hits,
    clearedQuestions: metrics.cleared_questions,
    extHits: metrics.ext_hits,
  };
}
