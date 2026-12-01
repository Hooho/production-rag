import { useChatStream } from "./hooks/useChatStream";
import { useToast } from "../../components/Toast/Toast";
import { finishedRoundsFor, useLiveChat } from "./hooks/liveChat";
import { LoadingSkeleton } from "../../components/LoadingSkeleton/LoadingSkeleton";
import { useState } from "react";
import { deleteSession } from "../../dao/chatSessions";
import type {
  ChatSessionSummary,
  HistoryRun,
} from "../../types/api/chatSessions";
import type { ChatResult } from "../../types/api/chat";
import type { FeedbackRecord } from "../../types/api/feedback";
import { ChatMessageSkeletonCards } from "./components/ChatMessageSkeletonCards/ChatMessageSkeletonCards";
import { HistoryRail } from "./components/HistoryRail/HistoryRail";
import { useChatScroll } from "./hooks/useChatScroll";
import { CompletedMessage } from "./components/CompletedMessage/CompletedMessage";
import { PendingMessage } from "./components/PendingMessage/PendingMessage";
import { ChatComposer } from "./components/ChatComposer/ChatComposer";

export default function Chat({
  sessionId,
  initialMessages,
  hiddenCount,
  loading,
  sessions,
  onNewChat,
  onOpenHistory,
  onOlderLoaded,
  onSessionDeleted,
  onMessageSaved,
  onFeedbackSaved,
}: {
  sessionId: string;
  initialMessages: ChatResult[];
  hiddenCount: number;
  loading: boolean;
  sessions: ChatSessionSummary[];
  onNewChat: () => void;
  onOpenHistory: (sessionId: string) => void;
  onOlderLoaded: (
    sessionId: string,
    older: ChatResult[],
    hidden: number,
  ) => void;
  onSessionDeleted: (sessionId: string) => void;
  onMessageSaved: (run: HistoryRun) => void;
  onFeedbackSaved: (value: FeedbackRecord) => void;
}) {
  const [messages, setMessages] = useState<ChatResult[]>(initialMessages);
  const toast = useToast();
  // 正在回答的问题放在 liveChat 里（按会话保存，不随组件卸载丢失）：切到别的页面再回来，进度还在。
  // streamAnswer 是回答生成过程中已收到的文字；complete 后以服务端最终回答为准（引用校验失败时最终回答会被替换）。
  const live = useLiveChat(sessionId);
  const busy = live?.busy ?? false;
  const pendingQuestion = live?.question ?? "";
  const pendingError = live?.error ?? "";
  const streamSteps = live?.steps ?? [];
  const streamAnswer = live?.answer ?? "";
  const streamRounds = live?.rounds ?? [];
  const [error, setError] = useState("");
  const [collapsedMessages, setCollapsedMessages] = useState<
    Record<string, boolean>
  >({});
  const {
    messagesRef,
    handleScroll,
    scrollToBottom,
    loadOlder,
    loadingOlder,
    latestMessages,
  } = useChatScroll({
    sessionId,
    initialMessages,
    hiddenCount,
    loading,
    onOlderLoaded,
    messages,
    setMessages,
    setCollapsedMessages,
    busy,
    pendingQuestion,
    streamSteps,
    streamAnswer,
    toast,
  });
  const { question, setQuestion, mode, chooseMode, roundsByRequest, submit } =
    useChatStream({
      sessionId,
      busy,
      latestMessages,
      setMessages,
      setError,
      scrollToBottom,
      onMessageSaved,
    });

  // 历史对话右键菜单里确认删除后调用：删除成功后通知上层更新列表；正在回答的会话后端会返回 409。
  async function removeSession(session: string) {
    try {
      await deleteSession(session);
      setError("");
      onSessionDeleted(session);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }

  // 反馈保存后更新当前会话的消息，并通知上层同步历史记录。
  function saveFeedback(value: FeedbackRecord) {
    setMessages((items) =>
      items.map((item) =>
        item.request_id === value.request_id
          ? { ...item, feedback: value }
          : item,
      ),
    );
    onFeedbackSaved(value);
  }
  function toggleMessage(requestId: string) {
    setCollapsedMessages((items) => ({
      ...items,
      [requestId]: !items[requestId],
    }));
  }

  function selectHistory(session: string) {
    onOpenHistory(session);
  }

  return (
    <section className="chat-layout">
      <HistoryRail
        sessions={sessions}
        activeSessionId={sessionId}
        onSelect={selectHistory}
        onNewChat={onNewChat}
        onDelete={(session) => void removeSession(session)}
        busy={busy}
      />
      <div className="chat-column">
        <div className="messages" ref={messagesRef} onScroll={handleScroll}>
          {loading ? (
            <LoadingSkeleton
              className="chat-loading-messages"
              label="正在加载聊天记录"
            >
              <ChatMessageSkeletonCards />
            </LoadingSkeleton>
          ) : (
            <>
              {hiddenCount > 0 && messages.length > 0 && (
                <div className="messages-older">
                  <button
                    className={`link-button button-sm ${loadingOlder ? "is-loading" : ""}`}
                    disabled={loadingOlder}
                    onClick={() => void loadOlder()}
                  >
                    更早的 {hiddenCount} 条消息
                  </button>
                </div>
              )}
              {messages.length === 0 && !busy && !pendingQuestion && (
                <div className="empty-state">
                  <div className="empty-orbit">✦</div>
                  <h2>从一个问题开始</h2>
                  <p>试试“退货政策是什么？”或“查询订单 A1001”。</p>
                </div>
              )}
              {messages.map((message, index) => {
                const requestId = message.request_id || `message-${index}`;
                return (
                  <CompletedMessage
                    key={requestId}
                    message={message}
                    index={hiddenCount + index + 1}
                    collapsed={collapsedMessages[requestId] ?? false}
                    onToggle={() => toggleMessage(requestId)}
                    rounds={
                      roundsByRequest[message.request_id] ??
                      finishedRoundsFor(message.request_id)
                    }
                    onFeedbackSaved={saveFeedback}
                  />
                );
              })}
              {pendingQuestion && (
                <PendingMessage
                  index={hiddenCount + messages.length + 1}
                  pendingQuestion={pendingQuestion}
                  busy={busy}
                  streamSteps={streamSteps}
                  streamRounds={streamRounds}
                  streamAnswer={streamAnswer}
                  pendingError={pendingError}
                  onRetry={() => void submit(pendingQuestion)}
                />
              )}
            </>
          )}
        </div>
        <ChatComposer
          mode={mode}
          busy={busy}
          sessionId={sessionId}
          question={question}
          chooseMode={chooseMode}
          setQuestion={setQuestion}
          submit={submit}
        />
        {error && <div className="field-error">{error}</div>}
      </div>
    </section>
  );
}
