import { GraphExperiments } from "./components/GraphExperiments/GraphExperiments";
import { Overview } from "./components/Overview/Overview";
import { Tasks } from "./components/Tasks/Tasks";

type ShowToast = (kind: "success" | "error", message: string) => void;
export type KnowledgeGraphTab = "overview" | "tasks" | "experiments";

// 全局「知识图谱」（只有管理员能看）：所有文档当前版本的图合在一起看，以及每份文档的建图状态。
// 第 1 期只能查看和建图；跨文档合并、拆分、别名表等维护功能在第 3 期。
export default function KnowledgeGraph({
  tab,
  onNavigate,
  onToast,
}: {
  tab: KnowledgeGraphTab;
  onNavigate: (path: string) => void;
  onToast: ShowToast;
}) {
  return (
    <div className="knowledge-graph-page">
      <header className="topbar">
        <div>
          <h1>知识图谱</h1>
          <p className="graph-note">
            所有文档当前版本的实体和关系合在一起：同一个实体在所有文档里共用一个点。只影响这里和文档的「实体关系」页签，不影响问答和评测。
          </p>
        </div>
      </header>
      <div
        className="document-detail-tabs"
        role="tablist"
        aria-label="知识图谱"
      >
        <button
          className={tab === "overview" ? "active" : ""}
          onClick={() => onNavigate("/graph")}
        >
          总图
        </button>
        <button
          className={tab === "tasks" ? "active" : ""}
          onClick={() => onNavigate("/graph/tasks")}
        >
          建图任务
        </button>
        <button
          className={tab === "experiments" ? "active" : ""}
          onClick={() => onNavigate("/graph/experiments")}
        >
          提取实验
        </button>
      </div>
      {tab === "experiments" ? (
        <GraphExperiments />
      ) : tab === "overview" ? (
        <Overview onNavigate={onNavigate} />
      ) : (
        <Tasks onNavigate={onNavigate} onToast={onToast} />
      )}
    </div>
  );
}
