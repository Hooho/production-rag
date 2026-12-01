import { ContextDetail } from "../ContextDetail/ContextDetail";

// 这一环收到的上下文：写明收到了哪几部分，最近问题逐条列出，滚动摘要可以展开。
// 以前单独放在"各次模型调用收到的上下文"里，没有标题，看不出是谁收到的、收到的是问题还是答案。
export function IntentContext({ context }: { context: unknown }) {
  if (!context || typeof context !== "object") return null;
  const value = context as {
    recent_questions?: string[];
    rolling_summary?: string;
    recent_order?: string;
  };
  const questions = value.recent_questions ?? [];
  const parts = [
    questions.length > 0
      ? `最近 ${questions.length} 个问题（只有问题，不含答案）`
      : "没有之前的问题",
  ];
  if (value.rolling_summary) parts.push("滚动摘要");
  if (value.recent_order) parts.push(`最近订单 ${value.recent_order}`);
  return (
    <div className="intent-context">
      <small>收到上下文：{parts.join(" + ")}</small>
      {questions.length > 0 && (
        <ol>
          {questions.map((question, index) => (
            <li key={index}>{question}</li>
          ))}
        </ol>
      )}
      {value.rolling_summary && (
        <ContextDetail
          title="滚动摘要"
          label={`查看滚动摘要（${value.rolling_summary.length} 字）`}
        >
          <p className="ag-delivery-text">{value.rolling_summary}</p>
        </ContextDetail>
      )}
    </div>
  );
}
