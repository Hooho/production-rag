import { ChatTraceTimeline } from "../ChatTraceTimeline/ChatTraceTimeline";
import { MarkdownAnswer } from "../../../../components/MarkdownAnswer/MarkdownAnswer";
import AnswerFeedback from "../Feedback/Feedback";
import { Tag } from "../../../../components/Tag/Tag";
import type { AgentRound } from "../../../../types/api/agent";
import type { ChatResult } from "../../../../types/api/chat";
import type { FeedbackRecord } from "../../../../types/api/feedback";
import { ContextDetail } from "../ContextDetail/ContextDetail";
import { AnswerSourceFilters } from "../AnswerSourceFilters/AnswerSourceFilters";

export function CompletedMessage({
  message,
  index,
  collapsed,
  onToggle,
  rounds,
  onFeedbackSaved,
}: {
  message: ChatResult;
  index: number;
  collapsed: boolean;
  onToggle: () => void;
  rounds?: AgentRound[];
  onFeedbackSaved: (value: FeedbackRecord) => void;
}) {
  const questionText =
    (message.steps.find((step) => step.id === "request")?.result
      ?.question as string) ?? "本轮问题";
  return (
    <article className={`message-card ${collapsed ? "is-collapsed" : ""}`}>
      <div className="message-index">{String(index).padStart(2, "0")}</div>
      <div className="message-content">
        <button
          className="message-toggle"
          onClick={onToggle}
          aria-expanded={!collapsed}
        >
          <span className="question-line">
            {questionText}
            {message.mode === "agent" && (
              <Tag size="sm" className="is-after" hue={true}>
                Agent
              </Tag>
            )}
          </span>
          <span className="collapse-icon">{collapsed ? "＋" : "−"}</span>
        </button>
        {!collapsed && (
          <div className="message-body">
            <ChatTraceTimeline
              steps={message.steps}
              answer={message.answer}
              sources={message.sources}
              traceId={message.trace_id}
              requestId={message.request_id}
              rounds={rounds}
            />
            <div className="answer">
              <MarkdownAnswer content={message.answer} />
            </div>
            {message.request_id && (
              <AnswerFeedback
                requestId={message.request_id}
                initial={message.feedback}
                onSaved={onFeedbackSaved}
              />
            )}
            {message.sources.length > 0 && (
              <ContextDetail
                title="回答来源"
                label={`来源 · ${message.sources.length} 条检索结果${
                  (message.relations?.length ?? 0) > 0
                    ? ` + ${message.relations!.length} 条图谱关系`
                    : ""
                }`}
              >
                <AnswerSourceFilters
                  sources={message.sources}
                  relations={message.relations ?? []}
                  answer={message.answer}
                />
              </ContextDetail>
            )}
            <div className="trace">链路编号：{message.trace_id}</div>
          </div>
        )}
      </div>
    </article>
  );
}
