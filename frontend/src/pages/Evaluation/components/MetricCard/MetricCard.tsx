import type { EvalRun } from "../../../../types/api/evalRuns";
import { formatMetric } from "../../utils/evalMetrics";
import { metricLabel } from "../../utils/evalMetrics";
import { metricCardDetails } from "../../utils/metricCardDetails";

// 指标卡片聚焦当前评测的真实数值和计算说明，避免没有基线时显示无意义的“无对比”占位文字。
export function MetricCard({
  metricKey,
  run,
  value,
}: {
  metricKey: string;
  run: EvalRun;
  value: number | null | undefined;
}) {
  const details = metricCardDetails(metricKey, run, value);
  return (
    <div className="ev-card">
      <div className="ev-card-label-row">
        <span className="ev-card-label">{metricLabel(metricKey, run)}</span>
      </div>
      <strong className="ev-card-value">
        {formatMetric(metricKey, value)}
      </strong>
      <div className="ev-card-explanation">
        {details.map((detail) => (
          <span key={detail}>{detail}</span>
        ))}
      </div>
    </div>
  );
}
