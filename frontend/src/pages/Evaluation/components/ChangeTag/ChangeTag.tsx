import type { EvalComparisonRow } from "../../../../types/api/evalRuns";
import { formatDuration as formatMs } from "../../../../utils/format";

// 与上一次对比的变化标记：箭头 + 文字，不只靠颜色区分变好变差。
export function ChangeTag({
  row,
  metricKey,
}: {
  row?: EvalComparisonRow;
  metricKey: string;
}) {
  if (!row || row.delta === null)
    return <span className="ev-change is-none">无对比</span>;
  const labels = { better: "变好", worse: "变差", same: "持平", unknown: "—" };
  const arrow = row.delta > 0 ? "↑" : row.delta < 0 ? "↓" : "→";
  const amount = metricKey.includes("_ms")
    ? formatMs(Math.abs(row.delta))
    : metricKey.startsWith("mrr")
      ? Math.abs(row.delta).toFixed(3)
      : `${Math.abs(row.delta * 100).toFixed(1)} 个百分点`;
  return (
    <span className={`ev-change is-${row.change}`}>
      {arrow} {labels[row.change]}
      {row.change !== "same" && <small>{amount}</small>}
    </span>
  );
}
