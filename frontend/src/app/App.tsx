import RetrievalLab from "../pages/RetrievalLab/RetrievalLab";
import { useToast } from "../Toast";
import DataManagement from "../pages/DataManagement/DataManagement";
import Evaluation from "../pages/Evaluation/Evaluation";
import Inspection from "../pages/Inspection/Inspection";
import KnowledgeGraph from "../pages/KnowledgeGraph/KnowledgeGraph";
import Overview from "../pages/Overview/Overview";
import Maintenance from "../pages/Maintenance/Maintenance";
import Memory from "../pages/Memory/Memory";
import "../guard.css";
import Settings from "../pages/Settings/Settings";
import { AgentStepView } from "../AgentTrace";
import { RetrievalDiagnostics as RetrievalDiagnosticsPanel } from "../components/RetrievalDiagnostics/RetrievalDiagnostics";
import { useEffect, useState, type ReactNode } from "react";
import {
  type AgentRound,
  LOGOUT_EVENT,
  listDataTypes,
  logout,
  storedUser,
  type AuthUser,
  type RetrievalDiagnosticsData,
  type Source,
  type TraceStep,
} from "../api";
import { formatResultLabel } from "../utils/formatResultLabel";
import Knowledge from "../pages/Knowledge/Knowledge";
import { useChatSessions } from "../pages/Chat/hooks/useChatSessions";
import { ChatLoading } from "../pages/Chat/components/ChatLoading/ChatLoading";
import Chat from "../pages/Chat/Chat";
import Login from "../pages/Login/Login";
import { AppShell } from "./components/AppShell/AppShell";
import { useAppRoute } from "./routing/useAppRoute";
import { RunSummary } from "../pages/Chat/components/RunSummary/RunSummary";
import { StackTag } from "../pages/Chat/components/StackTag/StackTag";
import { TraceStepCard } from "../pages/Chat/components/TraceStepCard/TraceStepCard";
import { TraceTimeline } from "../pages/Chat/components/TraceTimeline/TraceTimeline";
import { stepPurpose } from "../pages/Chat/utils/stepResultFields";

import { StepResult } from "../pages/Chat/components/StepResult/StepResult";

import { METHOD_LABELS } from "../components/RetrievalDiagnostics/constants";
import {
  poolCandidates,
  returnedCandidates,
  poolBreakdownText,
  splitReturned,
  textQueries,
} from "../components/RetrievalDiagnostics/utils/candidates";
import { CandidateChunksDialog } from "../components/RetrievalDiagnostics/components/CandidateChunksDialog/CandidateChunksDialog";

import type {
  DiagnosticsPart,
  RetrievalDiagnosticsProps,
} from "../components/RetrievalDiagnostics/types";

// 记住用户对工作区导航密度的选择，刷新后不必重复收起侧边栏。
const sidebarStorage = "atlas-rag-sidebar-collapsed";

function App() {
  // 当前登录用户；为空时显示登录页。原来保存的是访问密钥，现在令牌由 api.ts 统一管理。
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

  // 刷新令牌也失效时，api.ts 会发出退出事件，这里回到登录页。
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
            Diagnostics={RetrievalDiagnostics}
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
              views={{
                TraceTimeline: ChatTraceTimeline,
              }}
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

function ChatTraceTimeline({
  steps,
  live = false,
  answer,
  sources,
  traceId,
  requestId,
  rounds,
}: {
  steps: TraceStep[];
  live?: boolean;
  answer?: string;
  sources?: Source[];
  traceId?: string;
  requestId?: string;
  rounds?: AgentRound[];
}) {
  // 「本步结果」里的两个数字：点开看具体是哪几个分片（候选池、最终返回的）。
  const [drill, setDrill] = useState<{
    kind: "pool" | "returned";
    data: RetrievalDiagnosticsData;
  } | null>(null);
  const drillPool = drill?.kind === "pool" ? poolCandidates(drill.data) : [];
  const drillReturned =
    drill?.kind === "returned" ? returnedCandidates(drill.data) : [];
  return (
    <>
      <TraceTimeline steps={steps} live={live}>
        {traceRows(steps, {
          onPool: (data) => setDrill({ kind: "pool", data }),
          onReturned: (data) => setDrill({ kind: "returned", data }),
        }).map(({ step, part, title, detail, duration }, index) => (
          <TraceStepCard
            key={part ? `${step.id}-${part}` : step.id}
            step={step}
            index={index}
            live={live}
            title={part ? title : step.title}
            description={
              part
                ? PART_PURPOSES[part]
                : (step.status !== "failed" && stepPurpose(step.result)) ||
                  step.detail
            }
            duration={part ? duration : step.duration_ms}
          >
            {part ? (
              <div className="result-grid">
                <div className="result-row result-step_detail">
                  <span>{formatResultLabel("step_detail")}</span>
                  <div className="result-value">{detail}</div>
                </div>
                <div className="result-row result-diagnostics">
                  <span>{formatResultLabel("diagnostics")}</span>
                  <div className="result-value">
                    <RetrievalDiagnostics
                      part={part}
                      data={
                        step.result?.diagnostics as RetrievalDiagnosticsData
                      }
                      embeddingModel={String(step.result?.model_called ?? "")
                        .split("；")[0]
                        .replace("（向量模型）", "")}
                    />
                  </div>
                </div>
              </div>
            ) : step.id === "agent" ? (
              <AgentStepView
                step={step}
                requestId={requestId}
                rounds={rounds}
              />
            ) : step.id === "complete" && step.status !== "failed" ? (
              <RunSummary
                steps={steps}
                answer={answer}
                sources={sources}
                traceId={traceId}
              />
            ) : (
              <StepResult
                step={step}
                detail={
                  step.status !== "failed" && stepPurpose(step.result)
                    ? step.detail
                    : undefined
                }
                Diagnostics={RetrievalDiagnostics}
              />
            )}
          </TraceStepCard>
        ))}
      </TraceTimeline>
      {/* 从「本步结果」点开的两个弹窗：候选池和最终返回的分片。 */}
      {drill?.kind === "pool" && drillPool.length > 0 && (
        <CandidateChunksDialog
          open
          title={`交给重排的 ${drillPool.length} 个分片`}
          lead={`${poolBreakdownText(drillPool)}，共 ${drillPool.length} 个分片`}
          leadNote="按 RRF 得分排；每行写清楚这片是哪几路找到的、在各路的排名表里第几"
          candidates={drillPool}
          queries={textQueries(drill.data)}
          scoreKind="rrf"
          splitQuota
          rrfK={drill.data.config.rrf_k}
          fusion={drill.data.config.fusion}
          onClose={() => setDrill(null)}
        />
      )}
      {drill?.kind === "returned" && drillReturned.length > 0 && (
        <CandidateChunksDialog
          open
          title={`最终返回的 ${drillReturned.length} 个分片`}
          lead={`交给回答模型的 ${drillReturned.length} 个分片`}
          leadNote="按重排概率排；每行写清楚这片是哪几路找到的、在各路的排名表里第几"
          candidates={drillReturned}
          queries={textQueries(drill.data)}
          scoreKind="rerank"
          rrfK={drill.data.config.rrf_k}
          fusion={drill.data.config.fusion}
          onClose={() => setDrill(null)}
        />
      )}
    </>
  );
}

// 处理阶段里，一次检索（retrieval 步骤）拆成三步显示：权限范围 → 混合检索 → 重排与过滤。
// 后端仍是一条 retrieval 记录（追踪摘要、知识巡检、评测都读它），这里按诊断里的数据拆开，耗时用诊断里记的每步耗时。
// 正在进行、失败、没有诊断的检索照原样显示一步。
type TraceRow = {
  step: TraceStep;
  part?: DiagnosticsPart;
  title?: string;
  detail?: ReactNode;
  duration?: number;
};
const PART_PURPOSES: Record<DiagnosticsPart, string> = {
  scope: "按登录身份查出可检索的文档和图谱，作为查询条件交给每一路检索",
  recall:
    "向量、关键词、图检索各自召回，用 RRF 按名次融合；只被图找到的分片按图的名次单独进重排",
  rerank: "重排候选，按相关性阈值和返回上限决定交给回答模型的资料",
};

function traceRows(
  steps: TraceStep[],
  drill?: {
    onPool?: (data: RetrievalDiagnosticsData) => void;
    onReturned?: (data: RetrievalDiagnosticsData) => void;
  },
): TraceRow[] {
  const rows: TraceRow[] = [];
  for (const step of steps) {
    const data = step.result?.diagnostics as
      | RetrievalDiagnosticsData
      | undefined;
    if (step.id !== "retrieval" || step.status === "failed" || !data?.config) {
      rows.push({ step });
      continue;
    }
    const stats = (step.result?.stats ?? {}) as Record<string, number>;
    const timings = data.timings ?? {};
    const candidates = data.candidates ?? [];
    let hits = 0;
    for (const list of data.lists ?? []) hits += list.hits.length;
    // 真正交给回答模型的来源数：并入父块的分片不单独成源，不能算成一条来源。
    const returned = splitReturned(candidates).owners.length;
    const pooled = candidates.filter(
      (item) => item.status !== "not_in_pool",
    ).length;
    const methods = (data.config.methods ?? ["dense", "keyword"]).map(
      (method) => METHOD_LABELS[method] ?? method,
    );
    if (data.scope)
      rows.push({
        step,
        part: "scope",
        title: "权限范围",
        detail: `可检索 ${data.scope.total} 份文档${
          data.scope.graph_versions
            ? `，其中 ${data.scope.graph_versions.length} 份有生效图谱`
            : ""
        }`,
        duration: timings.scope_ms,
      });
    rows.push({
      step,
      part: "recall",
      title: "混合检索",
      detail: `${methods.join(" + ")}，共返回 ${hits} 个分片，去重后 ${candidates.length} 个`,
      duration: timings.recall_ms ?? stats.recall_ms,
    });
    rows.push({
      step,
      part: "rerank",
      title: "重排与过滤",
      // 两个数字都能点开看具体是哪几个分片：候选池一份、最终返回的一份。
      // 包一层 span：本步结果那格是 grid，直接放 fragment 会把两个数字拆成两行。
      detail: drill?.onPool ? (
        <span>
          <button
            type="button"
            className="link-button"
            onClick={() => drill.onPool?.(data)}
          >
            {data.config.reranked ? pooled : candidates.length} 个候选
          </button>
          {" → "}
          <button
            type="button"
            className="link-button"
            onClick={() => drill.onReturned?.(data)}
          >
            返回 {returned} 个
          </button>
        </span>
      ) : (
        `${data.config.reranked ? pooled : candidates.length} 个候选 → 返回 ${returned} 个`
      ),
      duration: timings.rerank_ms ?? stats.rerank_ms,
    });
  }
  return rows;
}

function RetrievalDiagnostics(props: RetrievalDiagnosticsProps) {
  return <RetrievalDiagnosticsPanel {...props} TechnologyTag={StackTag} />;
}

export default App;
