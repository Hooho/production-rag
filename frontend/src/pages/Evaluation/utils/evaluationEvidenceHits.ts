import type { EvalQuestion } from "../../../types/api/evalQuestions";

// 固定流程一道题命中几个计分项：按最后交给模型的资料算，被清空算 0。
export function fixedHits(question: EvalQuestion) {
  if (question.cleared) return 0;
  if (question.given_hits !== undefined && question.given_hits !== null)
    return question.given_hits;
  if (question.evidence.some((item) => item.given !== undefined))
    return question.evidence.filter((item) => item.given).length;
  return Math.round(
    (question.given_recall ?? question.stages?.final.recall ?? 0) *
      question.evidence_count,
  );
}

export function fixedRelationHits(question: EvalQuestion) {
  if (question.cleared) return 0;
  return (
    question.relation_hits ??
    question.evidence.filter((item) => item.given && item.via === "relation")
      .length
  );
}

export function fixedExtHits(question: EvalQuestion) {
  if (question.cleared) return 0;
  return (
    question.ext_hits ??
    question.evidence.filter((item) => item.given && item.via === "extension")
      .length
  );
}

// 这组配置有没有开图检索：统一配置（版本 2）看 methods；旧记录的 methods 恒是 dense+keyword，
// 只能看当时的全局开关 graph_retrieval。都拿不到返回 undefined（不知道，不置灰）。
