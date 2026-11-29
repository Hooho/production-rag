import { Tag } from "../../../../../../components/Tag/Tag";
import { passTone } from "../../../../../../utils/tags";
import type { EvalSetResult } from "../../../../../../types/api/evalRegression";
import { CHANGE_LABELS } from "../../regressionLabels";

export function RegressionResultItem({ result }: { result: EvalSetResult }) {
  const change = result.change ? CHANGE_LABELS[result.change] : null;
  const hasDetail =
    (result.documents?.length ?? 0) > 0 ||
    Boolean(result.answer) ||
    Boolean(result.judge?.correctness_reason);
  return (
    <li className={`rg-result ${result.passed ? "is-ok" : "is-bad"}`}>
      <div className="rg-result-head">
        <Tag dot tone={passTone(result.passed)}>
          {result.passed ? "通过" : "没通过"}
        </Tag>
        {change && (
          <Tag outline tone={change.tone}>
            {change.label}
          </Tag>
        )}
        <span className="rg-result-question">{result.question}</span>
      </div>
      <div className="rg-item-meta">
        <span className={`rg-expect is-${result.expect}`}>
          {result.expect === "answer" ? "应该回答" : "应该拒答"}
        </span>
        <span>提问人 {result.asker}</span>
        <span>{result.reason}</span>
        {typeof result.top_score === "number" && (
          <span>最相关资料 {result.top_score.toFixed(2)} 分</span>
        )}
      </div>
      {hasDetail && (
        <details className="rg-details">
          <summary>查看详情</summary>
          {result.documents && result.documents.length > 0 && (
            <div className="rg-text">
              检索到的文档：
              {result.documents
                .map(
                  (document) =>
                    `《${document.title}》${typeof document.score === "number" ? ` ${document.score.toFixed(2)} 分` : ""}`,
                )
                .join("、")}
            </div>
          )}
          {result.answer && (
            <div className="rg-text">
              <span className="rg-muted">回答：</span>
              {result.answer}
            </div>
          )}
          {result.judge?.correctness_reason && (
            <div className="rg-text">
              <span className="rg-muted">评审意见：</span>
              {result.judge.correctness_reason}
            </div>
          )}
        </details>
      )}
    </li>
  );
}
