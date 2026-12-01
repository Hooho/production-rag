import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { formatScore } from "../../utils/evalMetrics";
import { questionVerdict } from "../../utils/questionVerdict";
import { LOST_LABELS } from "../../utils/questionStages";

export function QuestionHeading({
  question,
  open,
  onToggle,
}: {
  question: EvalQuestion;
  open: boolean;
  onToggle: () => void;
}) {
  const verdict = questionVerdict(question);
  const first = question.evidence[0];
  return (
    <button
      className="ev-question-head"
      aria-expanded={open}
      onClick={onToggle}
    >
      <span className="ev-qid">{question.id}</span>
      <span className="ev-question-text">
        {question.question}
        <small>
          {question.type}
          {question.evidence_count > 1
            ? ` · ${question.evidence_count} 个计分项`
            : ""}
        </small>
      </span>
      <span className={`ev-verdict is-${verdict.key}`}>
        <b>
          {verdict.key === "good" ? "✓" : verdict.key === "warn" ? "◐" : "✕"}
        </b>
        {verdict.label}
      </span>
      <span
        className="ev-rank"
        title="计分项所在分片：RRF 名次 / 重排名次 / 最终来源编号"
      >
        {question.answerable
          ? first
            ? `RRF ${first.rrf_rank ?? "—"} · 重排 ${first.rerank_rank ?? "—"} · ${first.source_id ?? "未返回"}`
            : "—"
          : `返回 ${question.returned} 条`}
      </span>
      <span
        className="ev-lost"
        title={question.lost_stage ? LOST_LABELS[question.lost_stage].hint : ""}
      >
        {question.lost_stage
          ? LOST_LABELS[question.lost_stage].label
          : question.answerable
            ? "—"
            : question.max_probability === null
              ? "—"
              : `最高概率 ${formatScore(question.max_probability, 2)}`}
      </span>
      <span className="collapse-icon">{open ? "−" : "＋"}</span>
    </button>
  );
}
