import type {
  CheckReport,
  CheckStepName,
} from "../../../../../../types/api/graphChecks";
import { CHECK_INFO } from "../../../../utils/graphCheckOverview";

export function GraphCheckScanSummary({
  step,
  report,
  count,
  canEdit,
  busy,
  starting,
  onNext,
  onStart,
}: {
  step: CheckStepName;
  report: CheckReport;
  count: number;
  canEdit: boolean;
  busy: boolean;
  starting: boolean;
  onNext: () => void;
  onStart: () => void;
}) {
  const info = CHECK_INFO[step];
  const status = report.status;
  const running = status === "queued" || status === "running";
  return (
    <div className="gr-method">
      {step === "glean" ? (
        <p>
          按开始时选的范围（
          {report.params?.scope === "all"
            ? "全部分片"
            : "抽出很少的分片：0～1 个实体"}
          ），选出 <strong>{count}</strong> 片要让 AI 补抽。下一步 AI
          会逐片看原文和这片已经抽出的实体，只补漏掉的实体和关系。
        </p>
      ) : (
        <p>
          {info.hint} 找出 <strong>{count}</strong> 项可疑
          {report.scan ? `（${report.scan.duration_ms} 毫秒）` : ""}。
        </p>
      )}
      <p className="gc-example">例如：{info.example}</p>
      {status === "scanned" && (
        <div className="gr-actions">
          <button type="button" className="primary-button" onClick={onNext}>
            确认，进入下一步，让 AI 判断
          </button>
        </div>
      )}
      {canEdit && status !== "scanned" && !running && (
        <div className="gr-actions">
          <button
            type="button"
            className={`secondary-button${starting ? " is-loading" : ""}`}
            disabled={busy}
            onClick={onStart}
          >
            重新检查
          </button>
        </div>
      )}
    </div>
  );
}
