import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";
import type { ChatSessionSummary } from "../../../../types/api/chatSessions";
import { formatHistoryDate } from "../../../../utils/formatHistoryDate";

// 持续展示当前用户的历史会话，并允许恢复某个会话继续追问。
export function HistoryRail({
  sessions,
  activeSessionId,
  onSelect,
  onNewChat,
  onDelete,
  busy,
}: {
  sessions: ChatSessionSummary[];
  activeSessionId: string;
  onSelect: (sessionId: string) => void;
  onNewChat: () => void;
  onDelete: (sessionId: string) => void;
  busy: boolean;
}) {
  // 右键菜单：在鼠标位置弹出，点别处、按 Esc、滚动或窗口变化时关闭。
  // confirming：点了「删除对话」后，菜单原地变成一个小的确认框，不再弹浏览器自带的确认窗口。
  const [menu, setMenu] = useState<{
    sessionId: string;
    x: number;
    y: number;
    confirming?: boolean;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [menu]);
  function openMenu(event: ReactMouseEvent, sessionId: string) {
    event.preventDefault();
    // 靠近窗口右边或下边时往里收；按确认框的大小算，菜单变成确认框后也不超出可视区域。
    const width = 220;
    const height = 104;
    setMenu({
      sessionId,
      x: Math.min(event.clientX, window.innerWidth - width - 8),
      y: Math.min(event.clientY, window.innerHeight - height - 8),
    });
  }

  return (
    <aside className="chat-history-rail" aria-label="历史对话">
      <div className="history-rail-heading">
        <div className="history-rail-title">
          <strong>历史对话</strong>
        </div>
        <div className="history-rail-actions">
          <span className="history-count">{sessions.length}</span>
          <button
            className="history-new-chat"
            onClick={onNewChat}
            disabled={busy || !activeSessionId}
          >
            <span>＋</span>新对话
          </button>
        </div>
      </div>
      <div className="history-rail-list">
        {sessions.length === 0 ? (
          <div className="history-empty">还没有历史对话</div>
        ) : (
          sessions.map((item) => {
            return (
              <div
                className={`history-session ${item.session_id === activeSessionId ? "active" : ""}`}
                key={item.session_id}
                onContextMenu={(event) => openMenu(event, item.session_id)}
              >
                <div className="history-session-heading">
                  <span>{formatHistoryDate(item.updated)}</span>
                  <small>{item.count} 条消息</small>
                </div>
                <button
                  className="history-item history-conversation"
                  aria-current={
                    item.session_id === activeSessionId ? "true" : undefined
                  }
                  onClick={() => onSelect(item.session_id)}
                >
                  <strong>{item.title || "未命名对话"}</strong>
                  <small>
                    {item.route ? `${formatRoute(item.route)} · ` : ""}最后更新{" "}
                    {formatHistoryDate(item.updated, true)}
                  </small>
                </button>
              </div>
            );
          })
        )}
      </div>
      {/* 挂到 body 上：侧栏是 position: sticky，自成层叠上下文，菜单放在里面 z-index 再高也会被右边的输入框盖住。 */}
      {menu &&
        createPortal(
          <div
            ref={menuRef}
            className="history-context-menu"
            role="menu"
            style={{ left: menu.x, top: menu.y }}
          >
            {menu.confirming ? (
              <div className="history-delete-confirm" role="alertdialog">
                <p>删除这个对话？问答记录和会话记忆会一起删除，无法恢复。</p>
                <div className="history-delete-actions">
                  <button onClick={() => setMenu(null)}>取消</button>
                  <button
                    className="danger-solid"
                    autoFocus
                    onClick={() => {
                      const target = menu.sessionId;
                      setMenu(null);
                      onDelete(target);
                    }}
                  >
                    删除
                  </button>
                </div>
              </div>
            ) : (
              <button
                role="menuitem"
                className="danger"
                disabled={busy && menu.sessionId === activeSessionId}
                title={
                  busy && menu.sessionId === activeSessionId
                    ? "正在回答，回答完成后才能删除"
                    : undefined
                }
                onClick={() => setMenu({ ...menu, confirming: true })}
              >
                删除对话
              </button>
            )}
          </div>,
          document.body,
        )}
    </aside>
  );
}
function formatRoute(route: string) {
  // blocked：问题命中注入规则，被输入安全检查拦截。
  const labels: Record<string, string> = {
    agent: "Agent 模式",
    knowledge: "知识问答",
    order: "订单查询",
    data: "数据查询",
    follow_up: "继续追问",
    greeting: "问候",
    fallback: "通用问答",
    blocked: "已拦截",
  };
  return labels[route] ?? "知识问答";
}
