import type { EvalQuestion } from "../../../types/api/evalQuestions";

export function questionVerdict(question: EvalQuestion) {
  if (!question.answerable)
    return question.returned === 0
      ? { key: "good", label: "正确拒绝" }
      : question.cleared
        ? { key: "good", label: "正确清空" }
        : { key: "bad", label: "漏放" };
  // 完整检索流程：按最终交给模型的资料算；被充分性判断清空的单独标出来。
  if (question.cleared) return { key: "bad", label: "被清空" };
  const recall =
    (question.sufficiency ? question.given_recall : null) ??
    question.stages.final.recall ??
    0;
  if (recall >= 1) return { key: "good", label: "命中" };
  if (recall > 0) return { key: "warn", label: "部分命中" };
  return { key: "bad", label: "未命中" };
}
