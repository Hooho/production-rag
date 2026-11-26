import type { EvaluationSection } from "../../pages/Evaluation/Evaluation";
import type { KnowledgeGraphTab } from "../../pages/KnowledgeGraph/KnowledgeGraph";
import {
  MAINTENANCE_TABS,
  type MaintenanceTab,
} from "../../pages/Maintenance/Maintenance";

// 评测页面放在 /eval，与知识问答、知识库并列；历史记录和评测集分别使用独立子路由。
// 业务数据页放在 /data：录入和维护商品、订单等业务数据，也是聊天里数据查询工具的数据来源。
// 知识巡检页放在 /inspection，只对管理员显示。
export type Route =
  | { page: "chat" }
  | { page: "knowledge"; documentId?: string }
  | { page: "data" }
  | { page: "retrieval-lab" }
  | {
      page: "eval";
      section: EvaluationSection;
      runId?: string;
      batchId?: string;
      setId?: string;
      suiteId?: string;
    }
  | { page: "inspection" }
  | { page: "graph"; tab: KnowledgeGraphTab }
  | { page: "overview" }
  | { page: "memory"; sessionId?: string; tab?: "long" }
  | {
      page: "maintenance";
      tab: MaintenanceTab;
      promptId?: string;
      reviewId?: string;
    }
  | { page: "settings" };

// 根据浏览器地址解析当前页面路由。
export function readRoute(pathname = window.location.pathname): Route {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/knowledge") return { page: "knowledge" };
  if (path === "/knowledge/retrieval-lab") return { page: "retrieval-lab" };
  if (path === "/data") return { page: "data" };
  if (path === "/eval" || path === "/eval/runs")
    return { page: "eval", section: "history" };
  const evalBatch = path.match(/^\/eval\/batches\/([^/]+)$/);
  if (evalBatch)
    return {
      page: "eval",
      section: "history",
      batchId: decodeURIComponent(evalBatch[1]),
    };
  const evalRun = path.match(/^\/eval\/runs\/([^/]+)$/);
  if (evalRun)
    return {
      page: "eval",
      section: "history",
      runId: decodeURIComponent(evalRun[1]),
    };
  if (path === "/eval/dataset") return { page: "eval", section: "dataset" };
  if (path === "/eval/templates") return { page: "eval", section: "templates" };
  if (path === "/eval/corpus") return { page: "eval", section: "corpus" };
  if (path === "/eval/special") return { page: "eval", section: "special" };
  if (path.startsWith("/eval/special/"))
    return {
      page: "eval",
      section: "special",
      suiteId: decodeURIComponent(path.slice("/eval/special/".length)),
    };
  if (path === "/eval/regression")
    return { page: "eval", section: "regression" };
  if (path.startsWith("/eval/regression/"))
    return {
      page: "eval",
      section: "regression",
      setId: decodeURIComponent(path.slice("/eval/regression/".length)),
    };
  if (path === "/inspection") return { page: "inspection" };
  // 知识图谱（只对管理员显示）：/graph 总图，/graph/tasks 建图任务。
  if (path === "/graph") return { page: "graph", tab: "overview" };
  if (path === "/graph/experiments")
    return { page: "graph", tab: "experiments" };
  if (path === "/graph/tasks") return { page: "graph", tab: "tasks" };
  if (path === "/overview") return { page: "overview" };
  if (path === "/memory") return { page: "memory" };
  if (path === "/memory/long") return { page: "memory", tab: "long" };
  if (path.startsWith("/memory/"))
    return {
      page: "memory",
      sessionId: decodeURIComponent(path.slice("/memory/".length)),
    };
  // 系统管理：模型配置、RAG 配置、提示词、安全样本四个标签。旧地址 /prompts、/security 仍然能打开。
  if (path === "/maintenance") return { page: "maintenance", tab: "model" };
  if (path.startsWith("/maintenance/reviews/"))
    return {
      page: "maintenance",
      tab: "reviews",
      reviewId: decodeURIComponent(path.slice("/maintenance/reviews/".length)),
    };
  if (path.startsWith("/maintenance/prompts/"))
    return {
      page: "maintenance",
      tab: "prompts",
      promptId: decodeURIComponent(path.slice("/maintenance/prompts/".length)),
    };
  const maintenanceTab = MAINTENANCE_TABS.find(
    (item) => path === `/maintenance/${item.id}`,
  );
  if (maintenanceTab) return { page: "maintenance", tab: maintenanceTab.id };
  if (path === "/prompts") return { page: "maintenance", tab: "prompts" };
  if (path.startsWith("/prompts/"))
    return {
      page: "maintenance",
      tab: "prompts",
      promptId: decodeURIComponent(path.slice("/prompts/".length)),
    };
  if (path === "/security") return { page: "maintenance", tab: "security" };
  if (path === "/settings") return { page: "settings" };
  if (path.startsWith("/knowledge/")) {
    return {
      page: "knowledge",
      documentId: decodeURIComponent(path.slice("/knowledge/".length)),
    };
  }
  return { page: "chat" };
}
