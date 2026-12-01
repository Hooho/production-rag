import { runStatus } from "../../../../../../utils/tags";
import type {
  EvalSetKind,
  EvalSetLatest,
} from "../../../../../../types/api/evalRegression";
import { KIND_LABELS } from "../../regressionLabels";
import { formatTime } from "../../regressionLabels";
import { passText } from "../../regressionLabels";

export function RegressionLatestRun({
  kind,
  latest,
}: {
  kind: EvalSetKind;
  latest?: EvalSetLatest;
}) {
  if (!latest)
    return <span className="rg-muted">{KIND_LABELS[kind]}：还没跑过</span>;
  if (latest.status !== "completed")
    return (
      <span>
        {KIND_LABELS[kind]}：{runStatus(latest.status).label}
      </span>
    );
  const all = latest.summary.passed === latest.summary.total;
  return (
    <span>
      {KIND_LABELS[kind]}：
      <strong className={all ? "is-pass" : "is-fail"}>
        {passText(latest.summary)}
      </strong>
      （{formatTime(latest.finished)}）
    </span>
  );
}
