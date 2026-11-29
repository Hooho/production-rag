import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { formatScore } from "../../utils/evalMetrics";

// 生成的回答和评审结果，附评审理由便于人工抽查。
export function AnswerReview({ question }: { question: EvalQuestion }) {
  const judgement = question.judgement;
  return (
    <div className="ev-answer">
      <div className="ev-section-title">
        生成的回答
        {judgement && (
          <small>
            {judgement.judge === "rule" ? "固定拒答，按规则判定" : "大模型评审"}
            {judgement.refused ? " · 拒答" : ""}
          </small>
        )}
      </div>
      <p className="ev-answer-text">{question.answer}</p>
      {judgement && (
        <div className="ev-judge-grid">
          <div>
            <span>忠实度</span>
            <strong>{formatScore(judgement.faithfulness, 1)}</strong>
            <small>{judgement.faithfulness_reason}</small>
          </div>
          <div>
            <span>正确性</span>
            <strong>{formatScore(judgement.correctness, 1)}</strong>
            <small>{judgement.correctness_reason}</small>
          </div>
          <div>
            <span>引用有效性</span>
            <strong>{formatScore(judgement.citation, 1)}</strong>
            <small>{judgement.citation_reason}</small>
          </div>
        </div>
      )}
    </div>
  );
}
