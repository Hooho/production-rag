import {
  useEffect,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import {
  ConnectionLost,
  getChatLive,
  resumeChatStream,
  sendChatStream,
} from "../../../dao/chat";
import type { ChatMode, ChatResult, TraceStep } from "../../../types/api/chat";
import type { AgentRound } from "../../../types/api/agent";
import type { HistoryRun } from "../../../types/api/chatSessions";
import {
  clearLiveChat,
  getLiveChat,
  saveFinishedRounds,
  startLiveChat,
  updateLiveChat,
} from "./liveChat";

export function useChatStream({
  sessionId,
  busy,
  latestMessages,
  setMessages,
  setError,
  scrollToBottom,
  onMessageSaved,
}: {
  sessionId: string;
  busy: boolean;
  latestMessages: RefObject<ChatResult[]>;
  setMessages: Dispatch<SetStateAction<ChatResult[]>>;
  setError: (message: string) => void;
  scrollToBottom: (force?: boolean) => void;
  onMessageSaved: (run: HistoryRun) => void;
}) {
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<ChatMode>(() => {
    try {
      return localStorage.getItem("chat-mode") === "agent" ? "agent" : "fixed";
    } catch {
      return "fixed";
    }
  });
  const [roundsByRequest, setRoundsByRequest] = useState<
    Record<string, AgentRound[]>
  >({});
  function chooseMode(value: ChatMode) {
    setMode(value);
    try {
      localStorage.setItem("chat-mode", value);
    } catch {
      /* 存不了就只在本页生效 */
    }
  }

  // 把收到的进度事件写进 liveChat（按发问时的会话，组件卸载或切了会话也照样写）。
  function liveHandlers(session: string, rounds: AgentRound[]) {
    return {
      onStep: (step: TraceStep) =>
        updateLiveChat(session, (state) => {
          const index = state.steps.findIndex((item) => item.id === step.id);
          const steps =
            index < 0
              ? [...state.steps, step]
              : state.steps.map((item, position) =>
                  position === index ? step : item,
                );
          return { ...state, steps };
        }),
      onToken: (text: string) =>
        updateLiveChat(session, (state) => ({
          ...state,
          answer: state.answer + text,
        })),
      onRound: (round: AgentRound) => {
        rounds.push(round);
        updateLiveChat(session, (state) => ({ ...state, rounds: [...rounds] }));
      },
    };
  }

  // 回答完成：放进消息列表和历史记录，清掉正在回答的状态。同一个结果可能从原连接和续看两处到达，按 request_id 去重。
  function finishChat(
    session: string,
    current: string,
    result: ChatResult,
    rounds: AgentRound[],
  ) {
    if (rounds.length) {
      saveFinishedRounds(result.request_id, rounds);
      setRoundsByRequest((items) => ({
        ...items,
        [result.request_id]: rounds,
      }));
    }
    setMessages((items) =>
      items.some((item) => item.request_id === result.request_id)
        ? items
        : [...items, result],
    );
    clearLiveChat(session);
    const savedRun: HistoryRun = {
      id: result.request_id,
      session_id: session,
      question: current,
      response: result,
      created: new Date().toISOString(),
    };
    onMessageSaved(savedRun);
  }

  function failChat(session: string, reason: unknown) {
    const message = (reason as Error).message;
    setError(message);
    updateLiveChat(session, (state) => ({
      ...state,
      busy: false,
      error: message,
    }));
  }

  // 从后端的进度记录接着看：重放全部事件，所以先清空已经收到的部分，避免重复。
  function resume(session: string, requestId: string, current: string) {
    const rounds: AgentRound[] = [];
    updateLiveChat(session, (state) => ({
      ...state,
      busy: true,
      error: "",
      steps: [],
      answer: "",
      rounds: [],
    }));
    const handlers = liveHandlers(session, rounds);
    return resumeChatStream(
      requestId,
      handlers.onStep,
      handlers.onToken,
      handlers.onRound,
    ).then((result) => finishChat(session, current, result, rounds));
  }

  // 打开问答页（包括切页面回来、刷新页面）时，查这个会话有没有正在回答的问题，有就接着看进度。
  // 本页正在收着的（liveChat 里 busy）不用再查；已经在消息列表里的（刚回答完、历史已经读到）也不用。
  useEffect(() => {
    if (!sessionId || getLiveChat(sessionId)?.busy) return;
    let cancelled = false;
    getChatLive(sessionId)
      .then(({ live: state }) => {
        if (cancelled || !state || getLiveChat(sessionId)?.busy) return;
        if (
          latestMessages.current.some(
            (item) => item.request_id === state.request_id,
          )
        )
          return;
        startLiveChat(sessionId, state.question, state.mode);
        resume(sessionId, state.request_id, state.question).catch((reason) =>
          failChat(sessionId, reason),
        );
      })
      .catch(() => {
        /* 查不到进度不影响正常使用 */
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  // retry 传入上次没处理完的问题时直接重发它，不动输入框里正在写的内容。
  async function submit(retry?: string) {
    const current = (retry ?? question).trim();
    if (!current || !sessionId || busy || getLiveChat(sessionId)?.busy) return;
    if (retry === undefined) setQuestion("");
    // 发出新问题时回到底部并恢复跟随。
    requestAnimationFrame(() => scrollToBottom(true));
    // 回调里用发问时的 session，不用组件当前的（组件可能已经卸载，或者切到了别的会话）。
    const session = sessionId;
    const requestId = crypto.randomUUID();
    setError("");
    startLiveChat(session, current, mode);
    const rounds: AgentRound[] = [];
    const handlers = liveHandlers(session, rounds);
    try {
      const result = await sendChatStream(
        { session_id: session, request_id: requestId, question: current },
        handlers.onStep,
        handlers.onToken,
        mode,
        handlers.onRound,
      );
      finishChat(session, current, result, rounds);
    } catch (reason) {
      // 连接断了（网络波动、浏览器掐断后台连接），后端可能还在回答：改从进度记录接着看。
      if (reason instanceof ConnectionLost) {
        try {
          await resume(session, requestId, current);
          return;
        } catch (again) {
          failChat(session, again);
          return;
        }
      }
      failChat(session, reason);
    }
  }
  return { question, setQuestion, mode, chooseMode, roundsByRequest, submit };
}
