export function Verdict({
  verdict,
}: {
  verdict: { key: string; label: string };
}) {
  if (verdict.key === "none") return <span className="ag-muted">—</span>;
  return (
    <span className={`ev-verdict is-${verdict.key}`}>
      <b>{verdict.key === "good" ? "✓" : verdict.key === "warn" ? "◐" : "✕"}</b>
      {verdict.label}
    </span>
  );
}
