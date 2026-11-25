import { type ReactNode } from "react";

// 历史记录中的单个指标子项：把解释放在数值下方，用户不必再对照页面底部说明。
export function HistoryMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint: ReactNode;
}) {
  return (
    <div className="ev-history-metric-item">
      <span className="ev-history-metric-label">{label}</span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}
