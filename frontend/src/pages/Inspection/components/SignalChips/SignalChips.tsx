export function SignalChips({
  counts,
  labels,
}: {
  counts?: Record<string, number>;
  labels: Record<string, string>;
}) {
  const entries = Object.entries(counts ?? {}).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return null;
  return (
    <div className="inspection-signals">
      {entries.map(([key, count]) => (
        <span key={key} className="inspection-signal">
          {labels[key] ?? key} {count}
        </span>
      ))}
    </div>
  );
}

// 列表中的一行：标题、类型、出现次数和信号；展开后加载详情。
