import { Tag } from "../../../../../../components/Tag/Tag";
import { runStatus } from "../../../../../../utils/tags";
import type { EvalSetRun } from "../../../../../../types/api/evalRegression";
import { formatTime } from "../../regressionLabels";
import { passText } from "../../regressionLabels";

export function RegressionRunChip({
  run,
  selected,
  onClick,
}: {
  run: EvalSetRun;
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
      <span>{run.kind_label}</span>
      <span className="rg-muted">{formatTime(run.started)}</span>
      {run.status === "completed" ? (
        <strong
          className={
            run.summary.passed === run.summary.total ? "is-pass" : "is-fail"
          }
        >
          {passText(run.summary)}
        </strong>
      ) : (
        <Tag dot tone={status.tone}>
          {status.label}
        </Tag>
      )}
    </button>
  );
}
