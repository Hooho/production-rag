import type { ReactNode } from "react";
import { AgentTraceContent } from "../AgentTraceContent/AgentTraceContent";

export function AgentTraceField({
  name,
  note,
  children,
  raw = false,
  tag,
}: {
  name: string;
  note: string;
  children: ReactNode;
  raw?: boolean;
  tag?: string;
}) {
  return (
    <AgentTraceContent
      className={`agent-field ${raw ? "raw" : ""}`}
      title={name}
      label={
        <>
          {tag && <span className="agent-field-tag">{tag}</span>}
          <b>{name}</b>
          <span> · {note}</span>
        </>
      }
    >
      {children}
    </AgentTraceContent>
  );
}
