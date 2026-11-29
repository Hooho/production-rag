import type {
  InspectionCloseReason,
  InspectionGapSummary,
} from "../../../../types/api/inspection";

export function GapSummary({
  summary,
  reasons,
}: {
  summary: InspectionGapSummary;
  reasons: Record<InspectionCloseReason, string>;
}) {
  if (!summary.total) return null;
  const parts = (
    Object.entries(summary.reasonable_by_reason) as [
      InspectionCloseReason,
      number,
    ][]
  ).map(([key, count]) => `${reasons[key]} ${count}`);
  return (
    <div className="inspection-summary">
      <span>
        最近 {summary.days} 天有 <strong>{summary.total}</strong>{" "}
        次问答没答上来：
      </span>
      <span>
        合理拒答 <strong>{summary.reasonable}</strong> 次
        {parts.length > 0 && `（${parts.join("，")}）`}
      </span>
      <span>
        · 已解决 <strong>{summary.resolved}</strong> 次
      </span>
      <span>
        · 还需处理 <strong className="is-pending">{summary.pending}</strong> 次
      </span>
      {summary.other_ignored > 0 && (
        <span>· 其他无需处理 {summary.other_ignored} 次</span>
      )}
    </div>
  );
}
