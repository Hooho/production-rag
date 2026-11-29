import { ScoringItems } from "../../../ScoringItems/ScoringItems";
import { rewriteLabel } from "../../../../utils/evaluationVerdicts";
import type {
  EvalSuiteMethod,
  EvalSuiteSearchMode,
} from "../../../../../../types/api/evalSuites";
import type { EvalSpecialQuestion } from "../../../../../../types/api/evalSuiteResults";
import { Tag } from "../../../../../../components/Tag/Tag";
import { TypeTag } from "../../../TypeTag/TypeTag";
import { CHANGE_TONES, passTone } from "../../../../../../utils/tags";
import { SUFFICIENCY_SHORT } from "../../specialLabels";

export function SpecialQuestion({
  question,
  hues,
  method,
  searchMode,
}: {
  question: EvalSpecialQuestion;
  hues: Map<string, number>;
  method: EvalSuiteMethod;
  searchMode: EvalSuiteSearchMode;
}) {
  const change =
    question.previous_passed === undefined ||
    question.previous_passed === null ||
    question.previous_passed === question.passed
      ? null
      : question.passed
        ? { label: "新通过", tone: CHANGE_TONES.fixed }
        : { label: "新失败", tone: CHANGE_TONES.regressed };
  const judgement = question.judgement;
  return (
    <li className={`rg-result ${question.passed ? "is-ok" : "is-bad"}`}>
      <div className="rg-result-head">
        <Tag dot tone={passTone(question.passed)}>
          {question.passed ? "通过" : "没通过"}
        </Tag>
        {change && (
          <Tag outline tone={change.tone}>
            {change.label}
          </Tag>
        )}
        <TypeTag type={question.type} hues={hues} />
        <span className="rg-result-question">{question.question}</span>
      </div>
      <ScoringItems items={question.evidence ?? []} />
      {question.sufficiency && (
        <div className="rg-item-meta">
          {question.queries && question.queries.length > 0 && (
            <span>
              检索词：{question.queries.join(" / ")}（{rewriteLabel(question)}）
            </span>
          )}
          <span>
            {question.sufficiency.checked
              ? `充分性判断：${SUFFICIENCY_SHORT[question.sufficiency.verdict ?? ""] ?? "—"}`
              : "没做充分性判断"}
          </span>
          {question.sufficiency.retried && (
            <span>
              补充检索「{question.sufficiency.retry_query}」
              {question.sufficiency.retry_used ? "，采用了" : "，没变好"}
            </span>
          )}
          {question.cleared && (
            <span className="is-miss">资料被清空，线上会直接拒答</span>
          )}
          {!question.cleared &&
            question.first_given_recall !== undefined &&
            question.first_given_recall !== null &&
            question.given_recall !== undefined &&
            question.given_recall !== null &&
            question.given_recall > question.first_given_recall && (
              <span>补充检索把计分项补全了</span>
            )}
        </div>
      )}
      {method !== "retrieval" && (
        <div className="rg-item-meta">
          {judgement?.correctness !== undefined &&
            judgement?.correctness !== null && (
              <span>正确性 {judgement.correctness}</span>
            )}
          {method === "dialogue" && (
            <span>{question.summarized ? "触发了压缩" : "没有压缩"}</span>
          )}
          {method === "answer" && question.found === false && (
            <span>计分项没全部返回</span>
          )}
        </div>
      )}
      {(question.answer ||
        judgement?.correctness_reason ||
        question.turns?.length ||
        question.reference_answer) && (
        <details className="rg-details">
          <summary>查看详情</summary>
          {question.turns && question.turns.length > 0 && (
            <div className="rg-text">
              <span className="rg-muted">前面的提问：</span>
              <ol className="sp-turns">
                {question.turns.map((turn, index) => (
                  <li key={index}>{turn}</li>
                ))}
              </ol>
            </div>
          )}
          {question.answer && (
            <div className="rg-text">
              <span className="rg-muted">回答：</span>
              {question.answer}
            </div>
          )}
          {question.reference_answer && (
            <div className="rg-text">
              <span className="rg-muted">参考答案：</span>
              {question.reference_answer}
            </div>
          )}
          {judgement?.correctness_reason && (
            <div className="rg-text">
              <span className="rg-muted">评审意见：</span>
              {judgement.correctness_reason}
            </div>
          )}
        </details>
      )}
    </li>
  );
}
