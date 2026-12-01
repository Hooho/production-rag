export function ScoreBar({
  score,
  threshold,
}: {
  score: number;
  threshold: number;
}) {
  const over = score >= threshold;
  return (
    <span
      className={`sec-score ${over ? "is-over" : ""}`}
      title={`相似度 ${score.toFixed(3)}，阈值 ${threshold.toFixed(2)}`}
    >
      <span className="sec-score-track">
        <span style={{ width: `${Math.max(0, Math.min(1, score)) * 100}%` }} />
        <i style={{ left: `${threshold * 100}%` }} />
      </span>
      <b>{score.toFixed(2)}</b>
    </span>
  );
}
