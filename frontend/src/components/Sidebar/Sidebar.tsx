import type { AuthUser } from "../../types/api/auth";
import type { Route } from "../../routing/readRoute";
import { NavIcon } from "../NavIcon/NavIcon";

export function Sidebar({
  user,
  page,
  dataAllowed,
  sidebarCollapsed,
  toggleSidebar,
  navigate,
  handleLogout,
}: {
  user: AuthUser;
  page: Route["page"];
  dataAllowed: boolean | null;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  navigate: (path: string) => void;
  handleLogout: () => Promise<void>;
}) {
  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <div className="brand">
          <img className="brand-mark" src="/logo.svg" alt="" />
          <span className="brand-label">ATLAS</span>
        </div>
        <button
          className="sidebar-toggle"
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "展开侧边栏" : "收起侧边栏"}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? "展开侧边栏" : "收起侧边栏"}
        >
          <svg
            className="sidebar-toggle-icon"
            viewBox="0 0 20 20"
            aria-hidden="true"
            focusable="false"
          >
            <path d={sidebarCollapsed ? "m7 4 6 6-6 6" : "m13 4-6 6 6 6"} />
          </svg>
        </button>
      </div>
      <button
        className={page === "chat" ? "nav-item active" : "nav-item"}
        onClick={() => navigate("/chat")}
        title="知识问答"
      >
        <span className="nav-icon">
          <NavIcon name="spark" />
        </span>
        <span className="nav-label">知识问答</span>
      </button>
      <button
        className={page === "knowledge" ? "nav-item active" : "nav-item"}
        onClick={() => navigate("/knowledge")}
        title="知识库"
      >
        <span className="nav-icon">
          <NavIcon name="library" />
        </span>
        <span className="nav-label">知识库</span>
      </button>
      {user.is_admin && (
        <button
          className={page === "retrieval-lab" ? "nav-item active" : "nav-item"}
          onClick={() => navigate("/knowledge/retrieval-lab")}
          title="检索试验台"
        >
          <span className="nav-icon">
            <NavIcon name="target" />
          </span>
          <span className="nav-label">检索试验台</span>
        </button>
      )}
      <button
        className={page === "memory" ? "nav-item active" : "nav-item"}
        onClick={() => navigate("/memory")}
        title="记忆"
      >
        <span className="nav-icon">
          <NavIcon name="memory" />
        </span>
        <span className="nav-label">记忆</span>
      </button>
      {dataAllowed && (
        <button
          className={page === "data" ? "nav-item active" : "nav-item"}
          onClick={() => navigate("/data")}
          title="业务数据"
        >
          <span className="nav-icon">
            <NavIcon name="table" />
          </span>
          <span className="nav-label">业务数据</span>
        </button>
      )}
      {user.is_admin && (
        <button
          className={page === "eval" ? "nav-item active" : "nav-item"}
          onClick={() => navigate("/eval/runs")}
          title="评测"
        >
          <span className="nav-icon">
            <NavIcon name="target" />
          </span>
          <span className="nav-label">评测</span>
        </button>
      )}
      {user.is_admin && (
        <button
          className={page === "inspection" ? "nav-item active" : "nav-item"}
          onClick={() => navigate("/inspection")}
          title="知识巡检"
        >
          <span className="nav-icon">
            <NavIcon name="pulse" />
          </span>
          <span className="nav-label">知识巡检</span>
        </button>
      )}
      {user.is_admin && (
        <button
          className={page === "graph" ? "nav-item active" : "nav-item"}
          onClick={() => navigate("/graph")}
          title="知识图谱：所有文档的实体和关系、建图任务"
        >
          <span className="nav-icon">
            <NavIcon name="graph" />
          </span>
          <span className="nav-label">知识图谱</span>
        </button>
      )}
      {user.is_admin && (
        <button
          className={page === "overview" ? "nav-item active" : "nav-item"}
          onClick={() => navigate("/overview")}
          title="运行概览"
        >
          <span className="nav-icon">
            <NavIcon name="chart" />
          </span>
          <span className="nav-label">运行概览</span>
        </button>
      )}
      {user.is_admin && (
        <button
          className={page === "maintenance" ? "nav-item active" : "nav-item"}
          onClick={() => navigate("/maintenance")}
          title="系统管理：模型配置、RAG 配置、提示词、安全样本、文档审核"
        >
          <span className="nav-icon">
            <NavIcon name="wrench" />
          </span>
          <span className="nav-label">系统管理</span>
        </button>
      )}
      <button
        className={page === "settings" ? "nav-item active" : "nav-item"}
        onClick={() => navigate("/settings")}
        title="设置"
      >
        <span className="nav-icon">
          <NavIcon name="sliders" />
        </span>
        <span className="nav-label">设置</span>
      </button>
      <div className="sidebar-bottom">
        <div className="status-dot" />
        <span className="sidebar-status-label">
          {user.username}
          {user.is_admin ? "（管理员）" : ""}
        </span>
        <button
          className="logout-button"
          type="button"
          onClick={() => void handleLogout()}
        >
          退出登录
        </button>
      </div>
    </aside>
  );
}
