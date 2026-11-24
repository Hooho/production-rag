import { MarkdownAnswer } from "../../../../components/MarkdownAnswer/MarkdownAnswer";
import { AgentLiveRounds } from "../../../../AgentTrace";
import { type AgentRound, type TraceStep } from "../../../../api";
import { ChatAnswerSkeleton } from "../ChatAnswerSkeleton/ChatAnswerSkeleton";
import type { ChatViews } from "../../utils/chatViews";

export function PendingMessage({
  index,
  pendingQuestion,
  busy,
  streamSteps,
  streamRounds,
  streamAnswer,
  pendingError,
  onRetry,
  views,
}: {
  index: number;
  pendingQuestion: string;
  busy: boolean;
  streamSteps: TraceStep[];
  streamRounds: AgentRound[];
  streamAnswer: string;
  pendingError: string;
  onRetry: () => void;
  views: ChatViews;
}) {
  const { TraceTimeline } = views;
  return (
    <article className="message-card pending-message">
      <div className="message-index">{String(index).padStart(2, "0")}</div>
      <div className="message-content">
        <div className="pending-question">
          <span className="question-line">{pendingQuestion}</span>
          {busy && (
            <span className="pending-indicator">
              <span className="pulse-dot" />
              处理中
            </span>
          )}
        </div>
        <div className="message-body">
          <TraceTimeline steps={streamSteps} live={busy} />
          <AgentLiveRounds rounds={streamRounds} busy={busy} />
          {streamAnswer ? (
            <div className="answer">
              <MarkdownAnswer content={streamAnswer} streaming={busy} />
            </div>
          ) : busy ? (
            <ChatAnswerSkeleton />
          ) : null}
          {pendingError && (
            <div className="pending-error">
              <span>本次处理未完成，已保留收到的阶段记录：{pendingError}</span>
              {!busy && (
                <button
                  type="button"
                  className="pending-retry"
                  onClick={onRetry}
                >
                  重试
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
