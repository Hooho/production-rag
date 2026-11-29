import { ChatTraceTimeline } from "../ChatTraceTimeline/ChatTraceTimeline";
import { MarkdownAnswer } from "../../../../components/MarkdownAnswer/MarkdownAnswer";
import { AgentLiveRounds } from "../AgentLiveRounds/AgentLiveRounds";
import type { AgentRound } from "../../../../types/api/agent";
import type { TraceStep } from "../../../../types/api/chat";
import { ChatAnswerSkeleton } from "../ChatAnswerSkeleton/ChatAnswerSkeleton";

export function PendingMessage({
  index,
  pendingQuestion,
  busy,
  streamSteps,
  streamRounds,
  streamAnswer,
  pendingError,
  onRetry,
}: {
  index: number;
  pendingQuestion: string;
  busy: boolean;
  streamSteps: TraceStep[];
  streamRounds: AgentRound[];
  streamAnswer: string;
  pendingError: string;
  onRetry: () => void;
}) {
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
          <ChatTraceTimeline steps={streamSteps} live={busy} />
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
