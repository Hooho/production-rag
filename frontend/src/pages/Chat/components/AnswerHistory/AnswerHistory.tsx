import type { ReactNode } from "react";
import { ContextDetail } from "../ContextDetail/ContextDetail";
import { MemoryHistory } from "../MemoryHistory/MemoryHistory";

// 回答模型收到的对话历史。对话历史超过上限时，较早的对话被压缩成滚动摘要，只保留最近几轮原文，
// 所以会同时看到"一段摘要 + 几个问题"。组成说明直接显示，展开后按时间顺序分三段。
export function AnswerHistory({ result }: { result: Record<string, unknown> }) {
  const calls = Array.isArray(result.ai_memory_sent)
    ? (result.ai_memory_sent as Array<Record<string, unknown>>)
    : [];
  const call = calls[calls.length - 1] ?? {};
  const summary = String(call.memory_summary ?? "");
  const turns = Array.isArray(call.history_turns) ? call.history_turns : [];
  const question = String(result.current_question ?? "");
  const trigger =
    typeof result.memory_trigger_tokens === "number"
      ? `${result.memory_trigger_tokens} Token`
      : "上限";
  const parts: string[] = [];
  if (summary) parts.push(`更早对话的摘要（${summary.length} 字）`);
  if (turns.length > 0) parts.push(`最近 ${turns.length} 轮问答原文`);
  parts.push("本轮问题");
  let note = summary
    ? `对话历史超过 ${trigger} 时，较早的对话会被压缩成摘要，只保留最近 ${turns.length} 轮原文`
    : turns.length > 0
      ? `对话历史还没超过 ${trigger}，之前的问答全部原文发送`
      : "这是会话的第一个问题，没有之前的对话";
  if (result.summary_updated === true) note += "；本轮刚压缩过一次";
  const sections: Array<[string, ReactNode]> = [];
  if (summary)
    sections.push([
      "更早对话的摘要",
      <ContextDetail
        title="滚动摘要"
        label={`查看摘要（${summary.length} 字）`}
      >
        <p className="ag-delivery-text">{summary}</p>
      </ContextDetail>,
    ]);
  if (turns.length > 0)
    sections.push([
      `最近 ${turns.length} 轮问答（原文）`,
      <MemoryHistory items={turns} />,
    ]);
  if (question) sections.push(["本轮问题", <p>{question}</p>]);
  return (
    <div className="answer-history">
      <strong>{parts.join(" + ")}</strong>
      <small className="result-help">{note}</small>
      {sections.length > 0 && (
        <ContextDetail title="回答模型收到的对话历史">
          <ol className="intent-trace answer-history-list">
            {sections.map(([title, body], index) => (
              <li key={title}>
                <span className="intent-trace-mark">
                  <b>{index + 1}</b>
                </span>
                <div>
                  <strong>{title}</strong>
                  {body}
                </div>
              </li>
            ))}
          </ol>
        </ContextDetail>
      )}
    </div>
  );
}
