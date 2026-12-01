import RetrievalLab from "./pages/RetrievalLab/RetrievalLab";
import { useToast } from "./components/Toast/Toast";
import DataManagement from "./pages/DataManagement/DataManagement";
import Evaluation from "./pages/Evaluation/Evaluation";
import Inspection from "./pages/Inspection/Inspection";
import KnowledgeGraph from "./pages/KnowledgeGraph/KnowledgeGraph";
import "./styles/graph-review/index.css";
import Overview from "./pages/Overview/Overview";
import Maintenance from "./pages/Maintenance/Maintenance";
import Memory from "./pages/Memory/Memory";
// 保留聊天安全检查样式原有的层叠位置。
import "./pages/Chat/components/GuardRules/GuardLayers.css";
import Settings from "./pages/Settings/Settings";
import { TraceRetrievalDiagnostics } from "./pages/Chat/components/TraceRetrievalDiagnostics/TraceRetrievalDiagnostics";
import { useEffect, useState } from "react";
import { listDataTypes } from "./dao/businessData";
import { LOGOUT_EVENT, logout, storedUser } from "./dao/auth";
import type { AuthUser } from "./types/api/auth";
import Knowledge from "./pages/Knowledge/Knowledge";
import { useChatSessions } from "./pages/Chat/hooks/useChatSessions";
import { ChatLoading } from "./pages/Chat/components/ChatLoading/ChatLoading";
import Chat from "./pages/Chat/Chat";
import Login from "./pages/Login/Login";
import { AppShell } from "./components/AppShell/AppShell";
import { useAppRoute } from "./routing/useAppRoute";

// 记住用户对工作区导航密度的选择，刷新后不必重复收起侧边栏。
const sidebarStorage = "atlas-rag-sidebar-collapsed";

function App() {
  // 当前登录用户；为空时显示登录页。原来保存的是访问密钥，现在令牌由认证模块统一管理。
  const [user, setUser] = useState<AuthUser | null>(() => storedUser());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem(sidebarStorage) === "true",
  );
  // 操作结果统一用 Toast（Toast.tsx 的 ToastProvider 托管）；子页面通过 onToast 属性或 useToast 拿到的是同一个函数。
  const showToast = useToast();
  // 业务数据入口：只有对至少一类业务数据有查看权限时才显示；null 表示还在查询。
  // 评测入口只对管理员显示（后端评测接口也只允许管理员调用）。
  const [dataAllowed, setDataAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user) {
      setDataAllowed(null);
      return;
    }
    let cancelled = false;
    listDataTypes()
      .then((result) => {
        if (!cancelled) setDataAllowed(result.types.length > 0);
      })
      .catch(() => {
        if (!cancelled) setDataAllowed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const { route, navigate } = useAppRoute(user, dataAllowed);

  // 刷新令牌也失效时，认证模块会发出退出事件，这里回到登录页。
  useEffect(() => {
    function handleLogout() {
      setUser(null);
    }
    window.addEventListener(LOGOUT_EVENT, handleLogout);
    return () => window.removeEventListener(LOGOUT_EVENT, handleLogout);
  }, []);

  // 页面切换时保留已加载的会话和历史消息。
  const chat = useChatSessions(user, showToast);

  function handleLogin(value: AuthUser) {
    chat.prepareLogin(value.username);
    setUser(value);
  }

  async function handleLogout() {
    await logout();
    chat.clearSession();
    setUser(null);
  }

  // 用明确的切换函数同步 React 状态和本地偏好，避免导航切换时丢失布局选择。
  function toggleSidebar() {
    const nextCollapsed = !sidebarCollapsed;
    setSidebarCollapsed(nextCollapsed);
    localStorage.setItem(sidebarStorage, String(nextCollapsed));
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <>
      <AppShell
        user={user}
        page={route.page}
        dataAllowed={dataAllowed}
        sidebarCollapsed={sidebarCollapsed}
        toggleSidebar={toggleSidebar}
        navigate={navigate}
        handleLogout={handleLogout}
      >
        {chat.error && <div className="error-banner">{chat.error}</div>}
        {route.page === "settings" ? (
          <Settings user={user} onToast={showToast} />
        ) : route.page === "retrieval-lab" ? (
          user.is_admin ? (
            <RetrievalLab />
          ) : null
        ) : route.page === "data" && dataAllowed ? (
          <DataManagement onToast={showToast} />
        ) : route.page === "eval" && user.is_admin ? (
          <Evaluation
            runId={route.runId}
            batchId={route.batchId}
            section={route.section}
            setId={route.setId}
            suiteId={route.suiteId}
            onNavigate={navigate}
            onToast={showToast}
            Diagnostics={TraceRetrievalDiagnostics}
          />
        ) : route.page === "inspection" && user.is_admin ? (
          <Inspection onToast={showToast} />
        ) : route.page === "graph" && user.is_admin ? (
          <KnowledgeGraph
            tab={route.tab}
            onNavigate={navigate}
            onToast={showToast}
          />
        ) : route.page === "overview" && user.is_admin ? (
          <Overview />
        ) : route.page === "maintenance" && user.is_admin ? (
          <Maintenance
            tab={route.tab}
            promptId={route.promptId ?? null}
            reviewId={route.reviewId ?? null}
            onNavigate={navigate}
            onToast={showToast}
          />
        ) : route.page === "memory" ? (
          <Memory
            sessionId={route.sessionId ?? null}
            tab={route.tab}
            onNavigate={navigate}
          />
        ) : route.page === "chat" ? (
          chat.sessionLoading ? (
            <ChatLoading />
          ) : (
            <Chat
              sessionId={chat.sessionId}
              initialMessages={chat.savedMessages}
              hiddenCount={chat.hiddenCount}
              loading={chat.conversationLoading}
              sessions={chat.chatSessions}
              onNewChat={() => void chat.startNewChat()}
              onOpenHistory={(session) => void chat.openHistory(session)}
              onOlderLoaded={chat.recordOlder}
              onSessionDeleted={chat.removeHistory}
              onMessageSaved={chat.recordHistory}
              onFeedbackSaved={chat.recordFeedback}
            />
          )
        ) : (
          <Knowledge
            user={user}
            documentId={
              route.page === "knowledge" ? (route.documentId ?? null) : null
            }
            onToast={showToast}
            onNavigate={(documentId) =>
              navigate(
                documentId
                  ? `/knowledge/${encodeURIComponent(documentId)}`
                  : "/knowledge",
              )
            }
          />
        )}
      </AppShell>
    </>
  );
}

export default App;
