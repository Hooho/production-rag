import { tokens } from "../../utils/memoryDisplay";

// 记忆用量：当前 / 压缩阈值，以及还差多少触发下一次压缩。
export function Usage({
  used,
  limit,
  compact = false,
}: {
  used: number;
  limit: number;
  compact?: boolean;
}) {
  const ratio = limit ? Math.min(1, used / limit) : 0;
  const over = used >= limit;
  return (
    <div className={`mem-usage ${compact ? "is-compact" : ""}`}>
      <span className="mem-usage-track">
        <span
          className={`mem-usage-fill ${over ? "is-over" : ""}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </span>
      <span className="mem-usage-text">
        {tokens(used)} / {tokens(limit)} Token
        {!compact &&
          (over
            ? "（已超过阈值，下一轮会再次压缩）"
            : `（再多约 ${tokens(limit - used)} Token 会触发下一次压缩）`)}
      </span>
    </div>
  );
}
