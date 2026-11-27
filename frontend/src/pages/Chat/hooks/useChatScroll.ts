import type { ShowToast } from "../../../components/Toast/Toast";
import type { Dispatch, SetStateAction } from "react";
import { errorText } from "../../../components/Toast/Toast";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getSessionHistory } from "../../../dao/chatSessions";
import type { ChatResult, TraceStep } from "../../../dao/chat";
import { historyMessage } from "../utils/historyMessage";
import { collapsedStateForLast } from "../utils/collapsedStateForLast";

export function useChatScroll({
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
}: {
  sessionId: string;
  initialMessages: ChatResult[];
  hiddenCount: number;
  loading: boolean;
  onOlderLoaded: (
    sessionId: string,
    older: ChatResult[],
    hidden: number,
  ) => void;
  messages: ChatResult[];
  setMessages: Dispatch<SetStateAction<ChatResult[]>>;
  setCollapsedMessages: Dispatch<SetStateAction<Record<string, boolean>>>;
  busy: boolean;
  pendingQuestion: string;
  streamSteps: TraceStep[];
  streamAnswer: string;
  toast: ShowToast;
}) {
  const messagesRef = useRef<HTMLDivElement>(null);
  // 是否跟随到底部：用户往上滚动查看之前的内容时停止跟随，以用户操作优先；滚回底部附近又恢复跟随。
  // 以前生成过程中每来一段文字都滚到底，用户往上翻一点就被拉回去。
  const followRef = useRef(true);
  const scrollToBottom = (force = false) => {
    const element = messagesRef.current;
    if (!element || (!force && !followRef.current)) return;
    if (force) followRef.current = true;
    // 生成过程中用瞬时滚动：平滑滚动的中途也会触发 scroll 事件，会被误判成用户往上滚。
    element.scrollTo({ top: element.scrollHeight, behavior: "auto" });
  };
  const handleScroll = () => {
    const element = messagesRef.current;
    if (!element) return;
    followRef.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < 80;
    // 翻到接近顶部时读更早的 10 条。
    if (element.scrollTop < 120) void loadOlder();
  };

  // 往上翻页：取当前最早一条之前的 10 条，插到前面，并保持用户正在看的位置不跳。
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loadingOlderRef = useRef(false);
  const currentSessionRef = useRef(sessionId);
  currentSessionRef.current = sessionId;
  // 插入前记下滚动高度和位置，渲染后按新增的高度把 scrollTop 往下补，内容就停在原处。
  const prependRef = useRef<{ height: number; top: number } | null>(null);
  // 刚往前插入：下面按消息条数变化的处理（重新折叠、滚到底）这次跳过。
  const prependedRef = useRef(false);
  async function loadOlder() {
    if (loadingOlderRef.current || loading || hiddenCount <= 0) return;
    const first = latestMessages.current[0]?.request_id;
    if (!first) return;
    const session = sessionId;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    try {
      const page = await getSessionHistory(session, first);
      if (currentSessionRef.current !== session) return;
      const known = new Set(
        latestMessages.current.map((item) => item.request_id),
      );
      const older = page.messages
        .map(historyMessage)
        .filter((item) => !known.has(item.request_id));
      const hidden = page.has_more
        ? Math.max(0, page.total - latestMessages.current.length - older.length)
        : 0;
      const element = messagesRef.current;
      prependRef.current = element
        ? { height: element.scrollHeight, top: element.scrollTop }
        : null;
      prependedRef.current = older.length > 0;
      // 新读到的更早消息默认折叠，已经展开/折叠过的保持不变。
      setCollapsedMessages((items) => ({
        ...Object.fromEntries(older.map((item) => [item.request_id, true])),
        ...items,
      }));
      setMessages((items) => [...older, ...items]);
      onOlderLoaded(session, older, hidden);
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }

  // 上层的 initialMessages 有两种变化：切换会话（换成另一组消息，要回到底部），和本页刚问完、反馈后同步上去的
  // （内容和这里已经一样）。后一种不能再强制滚到底：以前回答一完成就同步上去，又触发这里，用户往上翻着也被拉回底部。
  const latestMessages = useRef(messages);
  latestMessages.current = messages;
  const mounted = useRef(false);
  useEffect(() => {
    const current = latestMessages.current;
    const same =
      current.length === initialMessages.length &&
      current.every(
        (item, index) => item.request_id === initialMessages[index].request_id,
      );
    // 第一次显示（包括从别的页面切回来）时也要回到底部。
    if (!mounted.current) {
      mounted.current = true;
      requestAnimationFrame(() => scrollToBottom(true));
    }
    if (same) return;
    setMessages(initialMessages);
    setCollapsedMessages(collapsedStateForLast(initialMessages));
    requestAnimationFrame(() => scrollToBottom(true));
  }, [initialMessages]);

  useLayoutEffect(() => {
    const element = messagesRef.current;
    const before = prependRef.current;
    if (!element || !before) return;
    prependRef.current = null;
    element.scrollTop = before.top + (element.scrollHeight - before.height);
  }, [messages]);

  useEffect(() => {
    if (prependedRef.current) {
      prependedRef.current = false;
      return;
    }
    setCollapsedMessages(collapsedStateForLast(messages));
    requestAnimationFrame(() => scrollToBottom());
  }, [messages.length]);

  // 消息都折叠着时 10 条可能不满一屏，出不了滚动条，没法往上翻：这时直接接着读，直到满屏或读完。
  useEffect(() => {
    if (loading || loadingOlder || hiddenCount <= 0) return;
    const frame = requestAnimationFrame(() => {
      const element = messagesRef.current;
      if (element && element.scrollHeight <= element.clientHeight + 120)
        void loadOlder();
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, hiddenCount, loading, loadingOlder]);

  useEffect(() => {
    if (busy || pendingQuestion) scrollToBottom();
  }, [busy, pendingQuestion, streamSteps, streamAnswer]);

  return {
    messagesRef,
    handleScroll,
    scrollToBottom,
    loadOlder,
    loadingOlder,
    latestMessages,
  };
}
