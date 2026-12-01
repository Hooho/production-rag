import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { EvalSpecialQuestion } from "../../../types/api/evalSuiteResults";

function change(now: boolean | undefined, before: boolean | null | undefined) {
  if (
    now === undefined ||
    before === undefined ||
    before === null ||
    before === now
  )
    return null;
  return now ? "新通过" : "新失败";
}

// 专项的一道题转成调参评测逐题对比用的格式，复用同一个列表和左右两栏的检索日志。
export function fromSpecial(
  question: EvalSpecialQuestion,
  hasFixed: boolean,
  seq: number,
): EvalQuestion {
  const notes = [
    hasFixed
      ? change(question.fixed_passed, question.previous_passed) &&
        `固定流程${change(question.fixed_passed, question.previous_passed)}`
      : null,
    change(question.agent_passed, question.previous_agent_passed) &&
      `Agent ${change(question.agent_passed, question.previous_agent_passed)}`,
  ].filter(Boolean);
  const recall = question.recall_final ?? (question.fixed_passed ? 1 : 0);
  return {
    id: question.id,
    seq,
    question: question.question,
    type: question.type ?? "未分类",
    answerable: true,
    evidence_count:
      question.evidence_count ?? question.agent?.evidence.length ?? 0,
    stages: (hasFixed
      ? {
          pool: { recall, rr: 0, rank: null },
          top: { recall, rr: 0, rank: null },
          final: { recall, rr: 0, rank: null },
        }
      : undefined) as EvalQuestion["stages"],
    lost_stage: question.lost_stage ?? null,
    evidence: (question.fixed_evidence ?? []).map((item) => ({
      ...item,
      rrf_rank: item.rrf_rank ?? null,
      rerank_rank: item.rerank_rank ?? null,
      rerank_probability: item.rerank_probability ?? null,
      status: item.status ?? "not_recalled",
    })),
    given_recall: question.given_recall,
    returned: question.returned ?? 0,
    max_probability: null,
    latency_ms: question.latency_ms ?? 0,
    queries: question.queries ?? [],
    rerank_query: question.rerank_query ?? "",
    query_source: question.rewrite?.classifier ?? "rule",
    first_given_recall: question.first_given_recall,
    given_hits: question.given_hits,
    ext_hits: question.ext_hits,
    rewrite: question.rewrite,
    retry: question.retry,
    cleared: question.cleared,
    flow_latency_ms: question.flow_latency_ms,
    graph_hits: question.graph_hits,
    material: question.material,
    sufficiency: question.sufficiency ?? undefined,
    query_routes: question.query_routes,
    sources: question.sources,
    agent: question.agent,
    compare: question.compare,
    note: notes.join(" · ") || undefined,
  };
}
