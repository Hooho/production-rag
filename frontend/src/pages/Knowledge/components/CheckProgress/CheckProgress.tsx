import { useEffect, useState } from "react";
import type { GraphReviewReport } from "../../../../types/api/graphReviews";
import { checkProgress, formatClock } from "../../utils/graphCheckProgress";

const loadingClass = (on: boolean) => (on ? " is-loading" : "");

export function CheckProgress({
  report,
  canControl,
  busy,
  action,
  onStop,
  onContinue,
}: {
  report: GraphReviewReport;
  canControl: boolean;
  busy: boolean;
  action: string | null;
  onStop: () => void;
  onContinue: () => void;
}) {
  const running = report.status === "queued" || report.status === "running";
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const value = checkProgress(report, now);
  const scanned = !!report.scan;
  const percent = value.total ? (value.done / value.total) * 100 : 0;
  return (
    <div className={`gc-progress${running ? "" : " is-stopped"}`}>
      <div className="gc-progress-head">
        <span className="gc-progress-phases">
          <span className={scanned ? "" : "is-active"}>
            ① 找可疑项
            {scanned
              ? `：${value.total} 组（${((report.scan?.duration_ms ?? 0) / 1000).toFixed(1)} 秒）`
              : "…"}
          </span>
          <span className={scanned && running ? "is-active" : ""}>
            ② 模型判断{scanned ? `：${value.done} / ${value.total}` : ""}
          </span>
        </span>
        {canControl &&
          (running ? (
            <button
              type="button"
              className={`secondary-button button-sm${loadingClass(action === "stop")}`}
              disabled={busy}
              title="判断完的保留，没判断的留到「继续检查」"
              onClick={onStop}
            >
              停止
            </button>
          ) : (
            <button
              type="button"
              className={`primary-button button-sm${loadingClass(action === "continue")}`}
              disabled={busy}
              title="只判断还没判断的，已经判断的和你的决定都保留"
              onClick={onContinue}
            >
              继续检查
            </button>
          ))}
      </div>
      <div className="gc-progress-bar">
        <span style={{ width: `${percent}%` }} />
      </div>
      <div className="gc-progress-stats">
        <span>
          {running ? "检查中" : "已停止"} · 已判断 {value.done} / {value.total}
        </span>
        {value.failed > 0 && <span>失败 {value.failed}</span>}
        {value.elapsed !== null && running && (
          <span>已用时 {formatClock(value.elapsed)}</span>
        )}
        {value.remaining !== null && running && (
          <span>预计还要 {formatClock(value.remaining)}</span>
        )}
        <span>token {value.tokens.toLocaleString()}</span>
        {running && <span>判断完的会先出现在下面，可以先处理</span>}
      </div>
    </div>
  );
}
