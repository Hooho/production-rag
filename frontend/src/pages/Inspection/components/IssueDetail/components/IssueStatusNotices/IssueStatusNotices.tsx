import type { InspectionIssueFull } from "../../../../../../types/api/inspection";
import { formatTime } from "../../../../utils/formatTime";
import { Explanation } from "../../../Explanation/Explanation";

export function IssueStatusNotices({ issue }: { issue: InspectionIssueFull }) {
  const { detail } = issue;
  return (
    <>
      {issue.status === "resolved" && detail.resolution && (
        <div className="inspection-notice is-green">{detail.resolution}</div>
      )}
      {issue.status === "open" && detail.verification && (
        <div className="inspection-notice is-red">
          {issue.fix_type_label && `上次处理：${issue.fix_type_label}。`}
          {detail.verification.message}（{formatTime(detail.verification.at)}）
        </div>
      )}
      <Explanation issue={issue} />
      {issue.status === "open" && detail.reopened && (
        <div className="inspection-notice is-red">
          {issue.fix_type_label &&
            !detail.verification &&
            `上次处理：${issue.fix_type_label}。`}
          标记为
          {detail.reopened.previous_status === "handled" ? "已处理" : "已解决"}
          之后又出现了 {detail.reopened.new_occurrences} 次，已重新打开（
          {formatTime(detail.reopened.at)}）。
        </div>
      )}
    </>
  );
}
