import type { EvalSuiteRunEntry } from "../../../../../../types/api/evalSuites";
import { Tag } from "../../../../../../components/Tag/Tag";
import { runStatus } from "../../../../../../utils/tags";
import { formatTime } from "../../specialLabels";

export function SuiteRunChip({
  run,
  selected,
  onClick,
}: {
  run: EvalSuiteRunEntry;
  selected: boolean;
  onClick: () => void;
}) {
  const status = runStatus(run.status);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={`rg-run ${selected ? "is-selected" : ""}`}
      onClick={onClick}
    >
      <span className="rg-muted">{formatTime(run.created)}</span>
      {run.status === "completed" && run.summary ? (
        <strong
          className={
            run.summary.passed === run.summary.count ? "is-pass" : "is-fail"
          }
        >
          {run.summary.passed} / {run.summary.count} 通过
        </strong>
      ) : (
        <Tag dot tone={status.tone}>
          {status.label}
        </Tag>
      )}
    </button>
  );
}
