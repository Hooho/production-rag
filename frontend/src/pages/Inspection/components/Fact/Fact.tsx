import { type ReactNode } from "react";

export function Fact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="inspection-fact">
      <div className="inspection-fact-label">{label}</div>
      <div className="inspection-fact-value">{children}</div>
    </div>
  );
}
