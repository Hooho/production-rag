import type { EvalQuestion } from "../../../types/api/evalQuestions";

export function evidenceChunkLists(question: EvalQuestion) {
  return (question.agent?.evidence ?? []).length
    ? (question.agent?.evidence ?? []).map((item) => item.chunk_ids ?? [])
    : (question.evidence ?? []).map((item, index) => [
        ...new Set(
          [
            item.chunk_id,
            ...(item.targets ?? []).map((target) => target.chunk_id),
            question.retry?.evidence?.[index]?.chunk_id,
            ...(question.retry?.evidence?.[index]?.targets ?? []).map(
              (target) => target.chunk_id,
            ),
          ].filter((id): id is string => Boolean(id)),
        ),
      ]);
}

export function graphRelationFilter(
  question: EvalQuestion,
  index: number,
  retry = false,
): string | null {
  const evidence = retry
    ? question.retry?.evidence?.[index]
    : question.evidence[index];
  if (evidence?.graph_filter_reason) return evidence.graph_filter_reason;
  const ids = new Set(
    (evidence?.targets ?? []).map((target) => target.chunk_id),
  );
  if (evidence?.chunk_id) ids.add(evidence.chunk_id);
  const diagnostics = retry
    ? question.retry?.diagnostics
    : question.diagnostics;
  const relations = (diagnostics?.graph?.relation_candidates ?? []).filter(
    (relation) => ids.has(relation.chunk_id),
  );
  if (!relations.length || relations.some((relation) => relation.kept))
    return null;
  return [
    ...new Set(
      relations.map((relation) => relation.reason || "关系筛选未保留"),
    ),
  ].join("；");
}
