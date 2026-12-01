export function EmptyRuns({ hasRuns }: { hasRuns: boolean }) {
  return (
    <div className="ev-empty">
      <h3>{hasRuns ? "请选择一次评测" : "还没有评测记录"}</h3>
      <p>在上方选好后点「开始评测」。</p>
    </div>
  );
}
