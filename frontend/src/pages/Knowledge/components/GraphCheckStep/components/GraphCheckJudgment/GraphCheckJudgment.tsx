import type {
  CheckJudgment,
  CheckReport,
} from "../../../../../../types/api/graphChecks";
import { ConfirmPopover } from "../../../../../../components/ConfirmPopover/ConfirmPopover";
import type { useGraphCheckStep } from "../../useGraphCheckStep";

const loadingClass = (on: boolean) => (on ? " is-loading" : "");

function clock(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export function GraphCheckJudgment({
  report,
  now,
  count,
  finished,
  failed,
  suggestedCount,
  toJudge,
  canEdit,
  busy,
  action,
  act,
  setSub,
}: {
  report: CheckReport;
  now: number;
  count: number;
  finished: CheckJudgment[];
  failed: number;
  suggestedCount: number;
  toJudge: number;
  canEdit: boolean;
  busy: boolean;
  action: string | null;
  act: ReturnType<typeof useGraphCheckStep>["act"];
  setSub: (sub: number) => void;
}) {
  const status = report.status;
  const running = status === "queued" || status === "running";
  const started = report.started ? Date.parse(report.started) : NaN;
  const durations = finished
    .map((row) => row.duration_ms ?? 0)
    .filter((value) => value > 0);
  const average = durations.length
    ? durations.reduce((sum, value) => sum + value, 0) / durations.length
    : 0;
  const tokens = finished.reduce(
    (sum, row) => sum + (row.input_tokens ?? 0) + (row.output_tokens ?? 0),
    0,
  );
  return (
    <>
      {(running || status === "stopped") && (
        <div className={`gc-progress${running ? "" : " is-stopped"}`}>
          <div className="gc-progress-head">
            <span className="gc-progress-phases">
              <span>① 要补抽的分片：{count} 片</span>
              <span className={running ? "is-active" : ""}>
                ② AI 判断：{finished.length} / {count}
              </span>
            </span>
            {canEdit &&
              (running ? (
                <button
                  type="button"
                  className={`secondary-button button-sm${loadingClass(action === "stop")}`}
                  disabled={busy}
                  onClick={() => void act("stop", "已停止：判断完的保留")}
                >
                  停止
                </button>
              ) : (
                <button
                  type="button"
                  className={`primary-button button-sm${loadingClass(action === "judge")}`}
                  disabled={busy}
                  onClick={() => void act("judge", "已继续：只判断还没判断的")}
                >
                  继续检查
                </button>
              ))}
          </div>
          <div className="gc-progress-bar">
            <span
              style={{
                width: `${count ? (finished.length / count) * 100 : 0}%`,
              }}
            />
          </div>
          <div className="gc-progress-stats">
            <span>
              {running ? "检查中" : "已停止"} · 已判断 {finished.length} /{" "}
              {count}
            </span>
            {failed > 0 && <span>失败 {failed}</span>}
            {running && !Number.isNaN(started) && (
              <span>已用时 {clock(now - started)}</span>
            )}
            {running && average > 0 && (
              <span>预计还要 {clock(average * toJudge)}</span>
            )}
            <span>token {tokens.toLocaleString()}</span>
            {running && <span>判断完的可以先到第 3 步处理</span>}
          </div>
        </div>
      )}
      <div className="gr-method">
        {status === "scanned" ? (
          <p>
            每项调用一次 AI。共 {count} 项
            {finished.length ? `，其中 ${finished.length} 项之前判断过` : ""}
            ，还要判断 <strong>{toJudge}</strong> 项，约{" "}
            <strong>{toJudge} 次</strong>调用。
          </p>
        ) : (
          <p>
            已判断 {finished.length}/{count} 项
            {failed ? `，失败 ${failed} 项` : ""}；AI 建议处理 {suggestedCount}{" "}
            项。
          </p>
        )}
        {report.prompt_tag && (
          <p className="gr-small">
            用的提示词：<code>{report.prompt_tag}</code>
            （在「提示词管理 · 知识图谱」里修改，改完点「全部重新判断」生效）
          </p>
        )}
        {canEdit && (
          <div className="gr-actions">
            {status === "scanned" && (
              <button
                type="button"
                className={`primary-button${loadingClass(action === "judge")}`}
                disabled={busy}
                onClick={() =>
                  void act("judge", "已开始 AI 判断").then(() => setSub(2))
                }
              >
                开始 AI 判断（约 {toJudge} 次调用）
              </button>
            )}
            {failed > 0 && ["ready", "stopped"].includes(status) && (
              <button
                type="button"
                className={`secondary-button${loadingClass(action === "retry-failed")}`}
                disabled={busy}
                onClick={() =>
                  void act("retry-failed", `已排队重试 ${failed} 项`)
                }
              >
                重试失败的 {failed} 项
              </button>
            )}
            {["ready", "stopped"].includes(status) && finished.length > 0 && (
              <ConfirmPopover
                message={`用当前提示词把 ${count} 项全部重新判断（约 ${count} 次调用）？现有的 AI 判断和还没写入的采纳 / 不采纳都会清掉；已写入图谱的不受影响。`}
                confirmText="全部重新判断"
                onConfirm={() =>
                  act("rejudge", "已开始全部重新判断").then(() => setSub(2))
                }
              >
                <button
                  type="button"
                  className={`secondary-button${loadingClass(action === "rejudge")}`}
                  disabled={busy}
                >
                  全部重新判断
                </button>
              </ConfirmPopover>
            )}
          </div>
        )}
      </div>
    </>
  );
}
