import { StackTag } from "../StackTag/StackTag";

// 长期记忆：跨会话记住的用户偏好、身份，问题改写和生成回答时作为用户画像发给模型。
export function LongMemoryUsed({ items }: { items: unknown[] }) {
  return (
    <div className="mem-block">
      <div className="mem-head">
        <StackTag kind="framework" variant="langgraph">
          LangGraph · Store（PostgreSQL）
        </StackTag>
        <strong>长期记忆 {items.length} 条</strong>
      </div>
      <small className="result-help">
        {items.length
          ? "跨会话记住的偏好和身份，问题改写和生成回答时作为用户画像发给模型，只用来调整回答方式"
          : "还没有长期记忆，或已在「会话记忆 › 长期记忆」里关闭"}
      </small>
      {items.length > 0 && (
        <ul className="long-memory-used">
          {items.map((item, index) => (
            <li key={index}>{String(item)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
