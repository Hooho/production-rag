import { count, percent } from "../../utils/agentTraceNumbers";

// 输入里的缓存命中：浅色是和上一轮相同、命中前缀缓存的部分，深色是本轮新增、按原价计费的部分。
export function AgentCacheBar({
  prompt,
  cached,
  first,
}: {
  prompt: number;
  cached: number;
  first: boolean;
}) {
  const hit = percent(cached, prompt);
  return (
    <div
      className="agent-cache"
      role="img"
      aria-label={`输入 ${prompt} tok，命中缓存 ${cached}`}
    >
      <div className="agent-cache-bar">
        <i className="hit" style={{ width: `${hit}%` }} />
        <i className="new" style={{ width: `${100 - hit}%` }} />
      </div>
      <div className="agent-cache-text">
        <span>
          本轮输入 <b>{count(prompt)}</b> tok
        </span>
        <span className="hit-text">
          命中缓存 <b>{count(cached)}</b> tok（{hit}%）
        </span>
        <span className="new-text">
          新增 <b>{count(prompt - cached)}</b> tok（{100 - hit}%）
          {first ? "：第 1 轮没有可复用的前缀" : "：本轮追加的消息，按原价计费"}
        </span>
      </div>
    </div>
  );
}
