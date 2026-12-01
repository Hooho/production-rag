import type { EvalSetRunFull } from "../../../../../../types/api/evalRegression";
import { KIND_LABELS } from "../../regressionLabels";
import { formatTime } from "../../regressionLabels";
import { passText } from "../../regressionLabels";
import { RegressionResultItem } from "../RegressionResultItem/RegressionResultItem";

// 一次运行的结果：先看总数和与上次相比的变化，没通过的排在前面。
export function RegressionRunResults({ run }: { run: EvalSetRunFull }) {
  if (run.status === "failed" || run.status === "interrupted")
    return <p className="rg-error">{run.error ?? "运行失败"}</p>;
  const summary = run.summary;
  const changes = summary.changes ?? {};
  const results = [...run.results].sort(
    (a, b) => Number(a.passed) - Number(b.passed),
  );
  return (
    <div className="rg-results">
      <div className="rg-summary">
        <span>
          <strong>{passText(summary)}</strong>
          {typeof summary.pass_rate === "number" &&
            `（${Math.round(summary.pass_rate * 100)}%）`}
        </span>
        {summary.by_expect?.answer && (
          <span>
            应该回答 {summary.by_expect.answer.passed} /{" "}
            {summary.by_expect.answer.total}
          </span>
        )}
        {summary.by_expect?.refuse && (
          <span>
            应该拒答 {summary.by_expect.refuse.passed} /{" "}
            {summary.by_expect.refuse.total}
          </span>
        )}
        {summary.previous ? (
          <span>
            和上次（{formatTime(summary.previous.started)}）比：新通过{" "}
            {changes.fixed ?? 0}，新失败{" "}
            <strong className={changes.regressed ? "is-fail" : ""}>
              {changes.regressed ?? 0}
            </strong>
          </span>
        ) : (
          <span className="rg-muted">
            这是第一次运行{KIND_LABELS[run.kind]}，没有可比较的上次结果
          </span>
        )}
      </div>
      <ul className="rg-result-list">
        {results.map((result) => (
          <RegressionResultItem key={result.item_id} result={result} />
        ))}
      </ul>
    </div>
  );
}
