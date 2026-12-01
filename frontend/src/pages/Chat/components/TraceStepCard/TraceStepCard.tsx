import type { ReactNode } from "react";
import type { TraceStep } from "../../../../types/api/chat";
import { durationTitle, formatDuration } from "../../../../utils/format";

export function TraceStepCard({
  step,
  index,
  live,
  title,
  description,
  duration,
  children,
}: {
  step: TraceStep;
  index: number;
  live: boolean;
  title?: string;
  description?: string;
  duration?: number;
  children: ReactNode;
}) {
  return (
    <details className={`trace-step ${step.status}`} open={live || undefined}>
      <summary>
        <span className="step-number">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="step-status">
          {step.status === "failed"
            ? "!"
            : step.status === "running"
              ? "·"
              : "✓"}
        </span>
        <span className="step-copy">
          <strong>{title}</strong>
          <small>{description}</small>
        </span>
        {duration !== undefined && (
          <time title={durationTitle(duration ?? 0)}>
            {formatDuration(duration ?? 0)}
          </time>
        )}
      </summary>
      <div className="step-result">{children}</div>
    </details>
  );
}
