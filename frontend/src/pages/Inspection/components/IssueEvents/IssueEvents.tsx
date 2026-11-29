import type { Dispatch, SetStateAction } from "react";
import type { InspectionIssueFull } from "../../../../types/api/inspection";
import type { ShowToast } from "../../../../types/toast";
import { EventItem } from "../EventItem/EventItem";
export function IssueEvents({
  issue,
  signals,
  setIssue,
  onToast,
}: {
  issue: InspectionIssueFull;
  signals: Record<string, string>;
  setIssue: Dispatch<SetStateAction<InspectionIssueFull | null>>;
  onToast: ShowToast;
}) {
  const detail = issue.detail;
  return (
    <>
      <h3 className="inspection-section-title">
        关联记录（{issue.occurrences}）
      </h3>
      <ul className="inspection-events">
        {issue.events.map((event) => (
          <EventItem
            key={`${event.source}:${event.source_id}`}
            issueId={issue.id}
            event={event}
            signals={signals}
            replay={detail.replays?.[`${event.source}:${event.source_id}`]}
            onReplayed={(key, value) =>
              setIssue(
                (current) =>
                  current && {
                    ...current,
                    detail: {
                      ...current.detail,
                      replays: { ...current.detail.replays, [key]: value },
                    },
                  },
              )
            }
            onToast={onToast}
          />
        ))}
      </ul>
      {issue.occurrences > issue.events.length && (
        <p className="inspection-hint">只显示最近 {issue.events.length} 条。</p>
      )}
    </>
  );
}
