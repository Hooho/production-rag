import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import {
  fixedHits,
  fixedExtHits,
  fixedRelationHits,
} from "../evaluationEvidenceHits";

export function summarizeModeCounts(
  questions: EvalQuestion[],
  hasFixed: boolean,
  hasAgent: boolean,
) {
  const answerable = questions.filter((question) => question.answerable);
  const unanswerable = questions.filter((question) => !question.answerable);
  const evidenceTotal = answerable.reduce(
    (sum, question) => sum + question.evidence_count,
    0,
  );
  let fixed: Record<string, number> = {};
  let agent: Record<string, number> = {};
  if (hasFixed) {
    const ran = answerable.filter((question) => question.stages);
    const hits = ran.map(fixedHits);
    fixed = {
      passed: ran.filter(
        (question, index) =>
          question.evidence_count > 0 && hits[index] >= question.evidence_count,
      ).length,
      count: ran.length,
      hits: hits.reduce((sum, value) => sum + value, 0),
      ext: ran.reduce((sum, question) => sum + fixedExtHits(question), 0),
      direct: ran.reduce(
        (sum, question, index) =>
          sum +
          hits[index] -
          fixedExtHits(question) -
          fixedRelationHits(question),
        0,
      ),
      retried: questions.filter((question) => question.retry?.used).length,
      cleared: answerable.filter((question) => question.cleared).length,
      rejected: ran.filter(
        (question) => question.cleared || question.returned === 0,
      ).length,
      accepted: unanswerable.filter(
        (question) =>
          question.stages && !question.cleared && question.returned > 0,
      ).length,
    };
  }
  if (hasAgent) {
    const ran = answerable.filter((question) => question.agent);
    const found = ran.map(
      (question) =>
        question.agent!.evidence.filter((item) => item.found).length,
    );
    const all = questions
      .filter((question) => question.agent)
      .map((question) => question.agent!);
    const searches = all.reduce((sum, item) => sum + item.searches, 0);
    agent = {
      passed: ran.filter(
        (question, index) =>
          question.agent!.status === "completed" &&
          question.evidence_count > 0 &&
          found[index] >=
            (question.agent!.evidence.length || question.evidence_count),
      ).length,
      count: ran.length,
      hits: found.reduce((sum, value) => sum + value, 0),
      ext: ran.reduce(
        (sum, question) =>
          sum +
          question.agent!.evidence.filter(
            (item) => item.found && item.via === "extension",
          ).length,
        0,
      ),
      context: ran.reduce(
        (sum, question) =>
          sum +
          question.agent!.evidence.filter(
            (item) => item.found && item.via === "context",
          ).length,
        0,
      ),
      direct: ran.reduce(
        (sum, question) =>
          sum +
          question.agent!.evidence.filter(
            (item) => item.found && item.via === "direct",
          ).length,
        0,
      ),
      searches,
      wasted: all.reduce((sum, item) => sum + (item.wasted_searches ?? 0), 0),
      forced: all.filter((item) => item.forced).length,
      failed: all.filter((item) => item.status !== "completed").length,
      rejected: ran.filter((question) => question.agent!.returned === 0).length,
      accepted: unanswerable.filter(
        (question) => question.agent && question.agent.returned > 0,
      ).length,
    };
  }
  return { answerable, unanswerable, evidenceTotal, fixed, agent };
}
