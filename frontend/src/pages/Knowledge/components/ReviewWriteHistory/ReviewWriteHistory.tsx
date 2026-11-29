import { Tag } from "../../../../components/Tag/Tag";
import type { GraphReviewReport } from "../../../../types/api/graphReviews";

const statuses: Record<string, string> = {
  prepared: "已生成方案，待写入",
  running: "处理中",
  completed: "完成",
  pending: "待开始",
  failed: "失败",
  skipped: "未执行",
};

export function ReviewWriteHistory({ report }: { report: GraphReviewReport }) {
  const records = report.applied?.records ?? report.execution?.records ?? [];
  return (
    <div className="gr-list">
      {report.status === "rewriting" && (
        <p className="gr-hint">正在按确认结果写入图谱（不调用模型）…</p>
      )}
      {report.applied ? (
        <p className="gr-small">
          上次写入：{report.applied.by} · {report.applied.at}，
          {report.applied.groups.length}{" "}
          个合并结果。之后补跑分片、重新写入时也会按这些合并。
        </p>
      ) : (
        report.status !== "rewriting" && (
          <p className="graph-note">
            还没有按确认结果写入过。图谱照常可用，合并是可选的。
          </p>
        )
      )}
      {records
        .filter((record) => record.status !== "skipped" || report.applied)
        .map((record) => (
          <article className="gr-card" key={record.id}>
            <header className="gr-card-head">
              <strong className="gr-grow">
                {record.name}
                <Tag size="sm" hue>
                  {record.type}
                </Tag>
              </strong>
              <Tag
                size="sm"
                dot
                tone={
                  record.status === "completed"
                    ? "success"
                    : record.status === "failed"
                      ? "danger"
                      : "neutral"
                }
              >
                {record.status === "skipped"
                  ? "跳过"
                  : (statuses[record.status] ?? record.status)}
              </Tag>
            </header>
            <p>由 {record.from_names?.join("、") || "—"} 合并</p>
            <p className="gr-small">
              {record.mention_count ?? 0} 条名字出处 ·{" "}
              {record.relation_count ?? 0} 条关系重新归属 ·{" "}
              {record.type_corrections ?? 0} 处类型纠正
            </p>
            {record.reason && <p className="gr-reason">{record.reason}</p>}
          </article>
        ))}
    </div>
  );
}
