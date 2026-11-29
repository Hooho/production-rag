import { useState } from "react";
import type { ReactNode } from "react";
import type { CSSProperties } from "react";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";

export function AgentTraceContent({
  title,
  label,
  children,
  className = "",
  id,
  style,
}: {
  title: string;
  label: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className} style={style}>
      <button
        type="button"
        id={id}
        className="agent-content-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {label}
        <span className="agent-content-open" aria-hidden="true">
          ↗
        </span>
      </button>
      {open && (
        <DetailDialog
          open
          title={title}
          onClose={() => setOpen(false)}
          className="agent-content-dialog"
        >
          <div className="agent-content-body">{children}</div>
        </DetailDialog>
      )}
    </div>
  );
}
