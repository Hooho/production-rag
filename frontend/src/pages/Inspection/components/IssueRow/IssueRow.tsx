import { Tag } from "../../../../components/Tag/Tag";
import { INSPECTION_STATUS_TONES } from "../../../../utils/tags";
import type {
  InspectionIssue,
  InspectionIssueFull,
} from "../../../../types/api/inspection";
import { formatTime } from "../../utils/formatTime";
import { SignalChips } from "../SignalChips/SignalChips";
import { IssueDetail } from "../IssueDetail/IssueDetail";
import type { ShowToast } from "../../../../types/toast";

export function IssueRow({
  issue,
  signals,
  open,
  onToggle,
  onChanged,
  onToast,
}: {
  issue: InspectionIssue;
  signals: Record<string, string>;
  open: boolean;
  onToggle: () => void;
  onChanged: (issue: InspectionIssueFull) => void;
  onToast: ShowToast;
}) {
  return (
    <li className={`inspection-item ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className="inspection-item-head"
        onClick={onToggle}
        aria-expanded={open}
      >
        <div className="inspection-item-main">
          <div className="inspection-item-tags">
            <span className={`inspection-kind is-${issue.kind}`}>
              {issue.kind_label}
            </span>
            <Tag dot tone={INSPECTION_STATUS_TONES[issue.status] ?? "neutral"}>
              {issue.status_label}
              {(issue.close_reason_label ||
                (issue.status !== "open" && issue.fix_type_label)) &&
                ` · ${issue.close_reason_label || issue.fix_type_label}`}
            </Tag>
            {issue.detail.diagnosis && issue.status !== "resolved" && (
              <span
                className={`inspection-category is-${issue.detail.diagnosis.category}`}
                title="离线重跑检索得出的拒答原因"
              >
                {issue.detail.diagnosis.label}
              </span>
            )}
            {issue.status === "open" && issue.detail.reopened && (
              <Tag dot tone="danger">
                处理后再次出现
              </Tag>
            )}
            {issue.status === "open" && issue.detail.verification && (
              <Tag dot tone="danger">
                验证未通过
              </Tag>
            )}
          </div>
          <div className="inspection-item-title">{issue.title}</div>
          <SignalChips counts={issue.detail.signals} labels={signals} />
        </div>
        {issue.kind === "parse_quality" ? (
          <div className="inspection-item-stats">
            <span>
              第 <strong>{issue.detail.version ?? "?"}</strong> 版 ·{" "}
              <strong>{issue.detail.chunks ?? 0}</strong> 段
            </span>
            <em>检查于 {formatTime(issue.detail.checked ?? issue.updated)}</em>
          </div>
        ) : (
          <div className="inspection-item-stats">
            <span>
              <strong>{issue.occurrences}</strong> 次 ·{" "}
              <strong>{issue.users}</strong> 人
            </span>
            <em>最近 {formatTime(issue.last_seen)}</em>
          </div>
        )}
      </button>
      {open && (
        <IssueDetail
          issueId={issue.id}
          signals={signals}
          onChanged={onChanged}
          onToast={onToast}
        />
      )}
    </li>
  );
}
