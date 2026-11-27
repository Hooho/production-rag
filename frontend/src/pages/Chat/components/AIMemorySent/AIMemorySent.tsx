import { ContextDetail } from "../ContextDetail/ContextDetail";
import { MemoryHistory } from "../MemoryHistory/MemoryHistory";
import { formatResultValue } from "../../utils/formatResultValue";

export function AIMemorySent({ items }: { items: unknown[] }) {
  if (items.length === 0) return <strong>本轮未向 AI 发送历史记忆</strong>;
  return (
    <div className="ai-memory-list">
      {items.map((item, index) => {
        const call =
          typeof item === "object" && item !== null
            ? (item as Record<string, unknown>)
            : {};
        const questions = Array.isArray(call.history_questions)
          ? call.history_questions
          : [];
        const turns = Array.isArray(call.history_turns)
          ? call.history_turns
          : [];
        const summary = String(
          call.memory_summary ?? call.existing_summary ?? "",
        );
        // 没有最近订单时不显示"近期订单记忆：无"；旧记录里值为空的也一样。
        const hasOrder = Boolean(call.redis_recent_order);
        const profile = Array.isArray(call.long_term_memory)
          ? call.long_term_memory
          : [];
        return (
          <article
            className="ai-memory-entry"
            key={`${String(call.target ?? "模型调用")}-${index}`}
          >
            <strong>{String(call.target ?? "模型调用")}</strong>
            {summary ? (
              <ContextDetail
                title="滚动摘要"
                label={`查看滚动摘要（${summary.length} 字）`}
              >
                <p className="ag-delivery-text">{summary}</p>
              </ContextDetail>
            ) : null}
            {questions.length > 0 ? (
              <ol>
                {questions.map((question, questionIndex) => (
                  <li key={questionIndex}>{String(question)}</li>
                ))}
              </ol>
            ) : null}
            {turns.length > 0 ? <MemoryHistory items={turns} /> : null}
            {hasOrder ? (
              <p>
                <span>近期订单记忆：</span>
                {formatResultValue(call.redis_recent_order)}
              </p>
            ) : null}
            {profile.length > 0 ? (
              <p>
                <span>长期记忆：</span>
                {profile.map(String).join("；")}
              </p>
            ) : null}
            {!summary &&
            questions.length === 0 &&
            turns.length === 0 &&
            !hasOrder &&
            profile.length === 0 ? (
              <span>本次调用未携带历史内容</span>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
