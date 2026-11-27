import { useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DialogHeaderContext } from "../../DialogHeaderContext";

export function DetailDialogHeaderActions({
  children,
}: {
  children: ReactNode;
}) {
  const host = useContext(DialogHeaderContext);
  return host ? createPortal(children, host) : null;
}
