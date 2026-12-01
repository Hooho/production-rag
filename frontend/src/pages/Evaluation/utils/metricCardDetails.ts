import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { EvalRun } from "../../../types/api/evalRuns";
import { SCORE_RULE, bandsText } from "./score";
import { GENERATION_METRIC_EXPLANATIONS } from "./evalMetrics";
import { FLOW_METRIC_EXPLANATIONS } from "./evalMetrics";
import { METRIC_HINTS } from "./evalMetrics";
import { summarizeHistoryEvidence } from "./historyEvidence";
import { metricSentence } from "./historyEvidence";

// 根据当前评测的逐题结果生成卡片说明，展示真实 chunk 数量而不是固定示例。
export function metricCardDetails(
  metricKey: string,
  run: EvalRun,
  value: number | null | undefined,
) {
  const sentence = metricSentence(
    metricKey,
    summarizeHistoryEvidence(run),
    run.config,
  );
  if (sentence) return [sentence];
  if (metricKey === "score") {
    const bands = (
      run.summary as unknown as { score_bands?: Record<string, number> } | null
    )?.score_bands;
    return bands ? [bandsText(bands), SCORE_RULE] : [SCORE_RULE];
  }
  const explanation =
    GENERATION_METRIC_EXPLANATIONS[metricKey] ??
    FLOW_METRIC_EXPLANATIONS[metricKey] ??
    METRIC_HINTS[metricKey];
  if (
    explanation &&
    ![
      "faithfulness",
      "correctness",
      "refusal_accuracy",
      "citation_validity",
    ].includes(metricKey)
  )
    return [explanation];

  const questions = run.questions ?? [];
  const judgedQuestions: EvalQuestion[] = [];
  for (const question of questions) {
    if (question.judgement) judgedQuestions.push(question);
  }
  if (judgedQuestions.length > 0) {
    if (metricKey === "refusal_accuracy") {
      let correctDecisions = 0;
      for (const question of judgedQuestions) {
        const shouldRefuse = !question.answerable;
        if (question.judgement?.refused === shouldRefuse) correctDecisions += 1;
      }
      return [`${correctDecisions} / ${judgedQuestions.length} 道判断正确`];
    }
    if (
      ["faithfulness", "correctness", "citation_validity"].includes(metricKey)
    ) {
      return [`${judgedQuestions.length} 道题的平均分`];
    }
  }
  if (
    [
      "faithfulness",
      "correctness",
      "refusal_accuracy",
      "citation_validity",
    ].includes(metricKey)
  ) {
    return ["本次评测暂无逐题大模型评审数据。"];
  }
  return ["本次评测暂无逐题数据。"];
}
