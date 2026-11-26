export function LogChange({
  label,
  className,
  items,
}: {
  label: string;
  className: string;
  items: string[];
}) {
  return (
    <div className={`long-log-change ${className}`}>
      <span className="long-log-label">{label}</span>
      <ul>
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
