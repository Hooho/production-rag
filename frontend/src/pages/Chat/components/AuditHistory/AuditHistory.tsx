import { StackTag } from "../StackTag/StackTag";
import { MemoryHistory } from "../MemoryHistory/MemoryHistory";

// 审计历史：MySQL 里每一轮问答的完整记录，用于显示历史和统计，不直接发给模型。问答列表默认折叠。
export function AuditHistory({ result }: { result: Record<string, unknown> }) {
  const items = Array.isArray(result.mysql_history) ? result.mysql_history : [];
  return (
    <div className="mem-block">
      <div className="mem-head">
        <StackTag kind="store">MySQL · runs 表</StackTag>
        <strong>{items.length} 轮问答</strong>
      </div>
      <small className="result-help">
        每一轮问答的完整记录，用于显示历史和统计，不直接发给模型
      </small>
      {items.length > 0 && (
        <details className="mem-fold">
          <summary>查看 {items.length} 轮问答</summary>
          <MemoryHistory items={items} />
        </details>
      )}
    </div>
  );
}
