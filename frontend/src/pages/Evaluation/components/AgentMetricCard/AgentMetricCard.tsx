export function AgentMetricCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="ev-card">
      <span className="ev-card-label">{label}</span>
      <strong className="ev-card-value">{value}</strong>
      {note && (
        <div className="ev-card-explanation">
          <span>{note}</span>
        </div>
      )}
    </div>
  );
}
