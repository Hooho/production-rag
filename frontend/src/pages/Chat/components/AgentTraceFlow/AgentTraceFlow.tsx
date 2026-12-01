import type { ReactNode } from "react";

export function AgentTraceFlow({
  kind,
  no,
  title,
  meta,
  children,
}: {
  kind: "in" | "out" | "prog" | "ret" | "next";
  no: string;
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <details className={`agent-flow-step ${kind}`}>
      <summary>
        <span className="agent-flow-no">{no}</span>
        <strong>{title}</strong>
        <span className="agent-flow-meta">{meta}</span>
      </summary>
      <div className="agent-flow-body">{children}</div>
    </details>
  );
}
