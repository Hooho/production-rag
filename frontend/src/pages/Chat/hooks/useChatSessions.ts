import { useEffect, useRef, useState } from "react";
import {
  createSession,
  getSessionHistory,
  listChatSessions,
} from "../../../dao/chatSessions";
import type {
  ChatSessionSummary,
  HistoryRun,
} from "../../../types/api/chatSessions";
import type { AuthUser } from "../../../types/api/auth";
import type { ChatResult } from "../../../types/api/chat";
import type { FeedbackRecord } from "../../../types/api/feedback";
import { errorText } from "../../../components/Toast/Toast";
import type { ShowToast } from "../../../types/toast";
import { historyMessage } from "../utils/historyMessage";

const sessionStorage = "atlas-rag-session-id";

export function useChatSessions(user: AuthUser | null, showToast: ShowToast) {
  const [sessionId, setSessionId] = useState("");
  const [savedMessages, setSavedMessages] = useState<ChatResult[]>([]);
  // 当前会话里还没读到的更早消息条数：一次只读最近 10 条，往上翻再分页取。
  const [hiddenCount, setHiddenCount] = useState(0);
  // 左侧历史对话列表，每个会话一行（GET /sessions）。
  const [chatSessions, setChatSessions] = useState<ChatSessionSummary[]>([]);
  // 点了历史对话、新会话的第一页还没回来：消息区显示骨架。openToken 防止连点两个会话时旧的结果覆盖新的。
  const [conversationLoading, setConversationLoading] = useState(false);
  const openToken = useRef(0);
  // 已经计入列表条数的问答：同一个结果可能从原连接和续看两处到达，只算一次。
  const recordedRuns = useRef(new Set<string>());
  const [sessionLoading, setSessionLoading] = useState(true);
  const [error, setError] = useState("");
  const [startingNewChat, setStartingNewChat] = useState(false);

  useEffect(() => {
    if (!user) return;
    // 切换账号时先回到骨架态，避免短暂复用上一个账号的会话内容。
    setSessionLoading(true);
    let cancelled = false;
    async function connect() {
      let currentSession = localStorage.getItem(sessionStorage) ?? "";
      let page: Awaited<ReturnType<typeof getSessionHistory>> | null = null;
      if (currentSession) {
        try {
          page = await getSessionHistory(currentSession);
        } catch {
          currentSession = "";
        }
      }
      if (!currentSession) {
        const created = await createSession();
        currentSession = created.session_id;
        localStorage.setItem(sessionStorage, currentSession);
      }
      const listed = await listChatSessions();
      if (cancelled) return;
      recordedRuns.current = new Set();
      setSessionId(currentSession);
      setChatSessions(listed.sessions);
      setSavedMessages(page ? page.messages.map(historyMessage) : []);
      setHiddenCount(page ? page.total - page.messages.length : 0);
    }
    connect()
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      })
      .finally(() => {
        if (!cancelled) setSessionLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.username]);

  function prepareLogin(username: string) {
    // 换账号时丢弃上个用户的会话，由初始化逻辑为新用户建立会话。
    if (username !== user?.username) localStorage.removeItem(sessionStorage);
    setError("");
  }

  function clearSession() {
    localStorage.removeItem(sessionStorage);
    setSessionId("");
    setSavedMessages([]);
    setHiddenCount(0);
    setChatSessions([]);
  }

  async function startNewChat() {
    if (startingNewChat) return;
    setStartingNewChat(true);
    setError("");
    try {
      const created = await createSession();
      openToken.current += 1;
      setConversationLoading(false);
      localStorage.setItem(sessionStorage, created.session_id);
      setSessionId(created.session_id);
      setSavedMessages([]);
      setHiddenCount(0);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setStartingNewChat(false);
    }
  }

  // 点历史对话：向后端读这个会话最近 10 条，更早的在消息区往上翻时再分页取。
  async function openHistory(session: string) {
    if (session === sessionId && !conversationLoading) return;
    const token = ++openToken.current;
    setConversationLoading(true);
    try {
      const page = await getSessionHistory(session);
      if (token !== openToken.current) return;
      localStorage.setItem(sessionStorage, session);
      setSessionId(session);
      setSavedMessages(page.messages.map(historyMessage));
      setHiddenCount(page.total - page.messages.length);
    } catch (reason) {
      if (token === openToken.current) showToast("error", errorText(reason));
    } finally {
      if (token === openToken.current) setConversationLoading(false);
    }
  }

  // 消息区往上翻读到的更早消息：放回上层，切到别的页面再回来时不用重新读。
  function recordOlder(session: string, older: ChatResult[], hidden: number) {
    if (session !== sessionId) return;
    setSavedMessages((items) => {
      const known = new Set(items.map((item) => item.request_id));
      return [...older.filter((item) => !known.has(item.request_id)), ...items];
    });
    setHiddenCount(hidden);
  }

  // 会话删除后从历史列表里去掉；删的是当前会话时换成一个新会话，不再停留在已经不存在的会话上。
  function removeHistory(session: string) {
    setChatSessions((items) =>
      items.filter((item) => item.session_id !== session),
    );
    if (session === sessionId) void startNewChat();
  }

  // 问答完成后同步到上层：历史记录，以及当前会话的消息。知识问答页切走时会卸载，切回来按 savedMessages 重新显示；
  // 以前只更新了历史记录，切到别的页面再回来就看不到刚问的问题（要刷新页面重新加载才有）。
  function recordHistory(run: HistoryRun) {
    if (!recordedRuns.current.has(run.id)) {
      recordedRuns.current.add(run.id);
      setChatSessions((items) => {
        const existing = items.find(
          (item) => item.session_id === run.session_id,
        );
        const updated: ChatSessionSummary = {
          session_id: run.session_id,
          title: existing?.title || run.question,
          count: (existing?.count ?? 0) + 1,
          updated: run.created,
          route: run.response.route,
        };
        return [
          updated,
          ...items.filter((item) => item.session_id !== run.session_id),
        ];
      });
    }
    if (run.session_id === sessionId) {
      setSavedMessages((items) =>
        items.some((item) => item.request_id === run.id)
          ? items
          : [
              ...items,
              {
                ...run.response,
                request_id: run.response.request_id || run.id,
                feedback: run.feedback,
              },
            ],
      );
    }
  }

  // 反馈保存后同步到历史记录和当前会话的消息，切换会话或页面再切回来时仍显示已提交的反馈。
  function recordFeedback(value: FeedbackRecord) {
    setSavedMessages((items) =>
      items.map((item) =>
        item.request_id === value.request_id
          ? { ...item, feedback: value }
          : item,
      ),
    );
  }

  return {
    sessionId,
    savedMessages,
    hiddenCount,
    chatSessions,
    conversationLoading,
    sessionLoading,
    error,
    prepareLogin,
    clearSession,
    startNewChat,
    openHistory,
    recordOlder,
    removeHistory,
    recordHistory,
    recordFeedback,
  };
}
