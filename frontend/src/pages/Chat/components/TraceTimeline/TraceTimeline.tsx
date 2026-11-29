import type { ReactNode } from "react";
import type { TraceStep } from "../../../../types/api/chat";
import { formatDuration } from "../../../../utils/format";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { totalElapsed } from "../../utils/totalElapsed";

export function TraceTimeline({
  steps,
  live,
  children,
}: {
  steps: TraceStep[];
  live: boolean;
  children: ReactNode;
}) {
  const elapsed = totalElapsed(steps);
  return (
    <details
      className={`trace-timeline ${live ? "is-live" : ""}`}
      open={live || undefined}
    >
      <summary className="trace-toggle">
        <span>{live ? "当前处理阶段" : "处理阶段"}</span>
        <strong>
          {steps.length} 个阶段
          {elapsed !== null ? ` · 共 ${formatDuration(elapsed)}` : ""}
          {live ? " · 实时更新" : ""}
        </strong>
        <span className="panel-chevron">⌄</span>
      </summary>
      <div className="trace-body">
        {children}
        {live && steps.length === 0 && (
          <LoadingSkeleton className="trace-waiting" label="正在等待处理阶段">
            <SkeletonBlock className="skeleton-line" />
            <SkeletonBlock className="skeleton-line-short" />
          </LoadingSkeleton>
        )}
      </div>
    </details>
  );
}
