import type { ChatMode } from "../../../../types/api/chat";

export function ChatComposer({
  mode,
  busy,
  sessionId,
  question,
  chooseMode,
  setQuestion,
  submit,
}: {
  mode: ChatMode;
  busy: boolean;
  sessionId: string;
  question: string;
  chooseMode: (value: ChatMode) => void;
  setQuestion: (value: string) => void;
  submit: () => Promise<void>;
}) {
  return (
    <div className="composer">
      <div className="chat-mode-row">
        <div className="chat-mode-switch" role="group" aria-label="问答模式">
          <button
            type="button"
            className={mode === "fixed" ? "active" : ""}
            onClick={() => chooseMode("fixed")}
            disabled={busy}
          >
            固定流程
          </button>
          <button
            type="button"
            className={mode === "agent" ? "active" : ""}
            onClick={() => chooseMode("agent")}
            disabled={busy}
          >
            Agent
          </button>
        </div>
        <span>
          {mode === "agent"
            ? "模型自己决定调用哪些工具、调用几次，资料齐了再回答"
            : "意图识别 → 路由 → 检索 → 回答，每个问题只走一条路"}
        </span>
      </div>
      <textarea
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void submit();
          }
        }}
        placeholder="询问知识库，或调用业务工具…"
        rows={3}
      />
      <button
        className="send-button"
        onClick={() => void submit()}
        disabled={busy || !sessionId}
      >
        {busy ? "处理中…" : "发送 ↑"}
      </button>
    </div>
  );
}
