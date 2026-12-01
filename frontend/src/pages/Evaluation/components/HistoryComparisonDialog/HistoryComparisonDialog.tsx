import { formatTime, KIND_LABELS } from "../../utils/historyDisplay";
import Table from "../../../../components/Table/Table";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import type { EvalComparison } from "../../../../types/api/evalRuns";
import { formatDurationDelta } from "../../../../utils/format";
import { modesLabel } from "../../utils/evaluationModes";
import { formatMetric } from "../../utils/evalMetrics";
import { METRIC_HINTS } from "../../utils/evalMetrics";
import { scopeLabel } from "../../utils/runScope";
import { ChangeTag } from "../ChangeTag/ChangeTag";

export function HistoryComparisonDialog({
  comparison,
  onClose,
}: {
  comparison: EvalComparison;
  onClose: () => void;
}) {
  return (
    <DetailDialog open title="对比结果" onClose={onClose} size="table">
      <div className="ev-compare-runs">
        <div>
          <span>基准（较早）</span>
          <strong>{formatTime(comparison.base.created)}</strong>
          <small>
            {KIND_LABELS[comparison.base.kind]}
            {comparison.base.kind === "retrieval"
              ? ` · ${modesLabel(comparison.base)}`
              : ""}{" "}
            · {scopeLabel(comparison.base.config)}
          </small>
        </div>
        <span className="ev-compare-arrow" aria-hidden="true">
          →
        </span>
        <div>
          <span>对比（较新）</span>
          <strong>{formatTime(comparison.target.created)}</strong>
          <small>
            {KIND_LABELS[comparison.target.kind]}
            {comparison.target.kind === "retrieval"
              ? ` · ${modesLabel(comparison.target)}`
              : ""}{" "}
            · {scopeLabel(comparison.target.config)}
          </small>
        </div>
      </div>
      {comparison.settings_diff && comparison.settings_diff.length > 0 && (
        <div className="ev-settings-diff">
          两次评测之间改过 {comparison.settings_diff.length} 项：
          {comparison.settings_diff
            .map(
              (item) =>
                `${item.key} ${String(item.base)} → ${String(item.target)}`,
            )
            .join("；")}
          。分数变化可能来自这些改动。
        </div>
      )}
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table"
      >
        <thead>
          <tr>
            <th>指标</th>
            <th className="num">基准</th>
            <th className="num">对比</th>
            <th className="num">变化</th>
            <th>结论</th>
          </tr>
        </thead>
        <tbody>
          {comparison.metrics.map((row) => (
            <tr key={row.key}>
              <td title={METRIC_HINTS[row.key]}>
                {row.label}
                <small className="diag-sub">
                  {row.direction === "higher" ? "越高越好" : "越低越好"}
                </small>
              </td>
              <td className="num">{formatMetric(row.key, row.base)}</td>
              <td className="num">{formatMetric(row.key, row.target)}</td>
              <td className="num">
                {row.delta === null
                  ? "—"
                  : row.key.includes("_ms")
                    ? formatDurationDelta(row.delta)
                    : row.key.startsWith("mrr")
                      ? `${row.delta > 0 ? "+" : ""}${row.delta.toFixed(3)}`
                      : `${row.delta > 0 ? "+" : ""}${(row.delta * 100).toFixed(1)} 个百分点`}
              </td>
              <td>
                <ChangeTag row={row} metricKey={row.key} />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </DetailDialog>
  );
}
