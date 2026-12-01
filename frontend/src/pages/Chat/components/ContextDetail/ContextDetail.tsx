import { createContext, useContext, useState, type ReactNode } from "react";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { InfoPopover } from "../../../../components/InfoPopover/InfoPopover";

const ContextDetailDepth = createContext(0);

export function ContextDetail({
  title,
  label = "查看详情",
  children,
}: {
  title: string;
  label?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const depth = useContext(ContextDetailDepth);
  const body = (
    <ContextDetailDepth.Provider value={depth + 1}>
      {children}
    </ContextDetailDepth.Provider>
  );
  return (
    <div className="ai-memory-collapse">
      {depth >= 2 ? (
        <InfoPopover title={title} content={() => body}>
          <button type="button" className="link-button button-sm">
            {label}
          </button>
        </InfoPopover>
      ) : (
        <>
          <button
            type="button"
            className="link-button button-sm"
            onClick={() => setOpen(true)}
          >
            {label}
          </button>
          {open && (
            <DetailDialog open title={title} onClose={() => setOpen(false)}>
              {body}
            </DetailDialog>
          )}
        </>
      )}
    </div>
  );
}
