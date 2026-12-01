import type { EvalRun } from "../../../../types/api/evalRuns";
import { runStatus } from "../../../../utils/tags";

export function RunStatus({ run, live }: { run: EvalRun; live: boolean }) {
  if (run.status === "running" && live)
    return (
      <div className="ev-empty">
        <h3>评测进行中</h3>
        <p>
          已完成 {run.progress?.done ?? 0} / {run.progress?.total || "…"}{" "}
          次检索，完成后自动显示结果。
        </p>
      </div>
    );
  return (
    <div className="ev-empty">
      <h3>{runStatus(run.status).label}</h3>
      <p>
        {run.error ?? "这次评测没有正常结束（进程可能中途退出），请重新运行。"}
      </p>
    </div>
  );
}
