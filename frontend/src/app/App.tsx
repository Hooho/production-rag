import RetrievalLab from "../pages/RetrievalLab/RetrievalLab";
import Table from "../Table";
import { DetailDialog } from "../DetailDialog";
import { ContextRelationTable } from "../ContextRelations";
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
import { GraphRetrievalTrace } from "../GraphRetrievalTrace";
import { formatDuration } from "../format";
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
import { formatNumber } from "../utils/formatNumber";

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
import { CandidateDetailDialog } from "../components/RetrievalDiagnostics/components/CandidateDetailDialog/CandidateDetailDialog";

import { RetrievalScope } from "../components/RetrievalDiagnostics/components/RetrievalScope/RetrievalScope";
import { TextRecall } from "../components/RetrievalDiagnostics/components/TextRecall/TextRecall";
import { RetrievalFunnel } from "../components/RetrievalDiagnostics/components/RetrievalFunnel/RetrievalFunnel";
import { summarizeRetrieval } from "../components/RetrievalDiagnostics/utils/summarizeRetrieval";

import { RankingDialog } from "../components/RetrievalDiagnostics/components/RankingDialog/RankingDialog";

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

// 检索诊断面板：把后端每一步的计算结果完整展示出来，便于理解一条来源为什么被返回或被丢弃。
// 分三块（docs：claude/graph-retrieval-phase2-plan.md 第一部分第四节）：
//   scope  权限范围：可检索的文档、图检索范围；
//   recall 混合检索：向量 / 关键词 / 图检索三个模块，各自的排名表，再用 RRF 融合；
//   rerank 重排与过滤：重排、阈值、返回上限、整体漏斗、候选明细。
// 处理阶段里一次检索拆成三步显示，每步传自己的 part；补充检索、评测、Agent 里不传 part，三块依次显示。
type DiagnosticsPart = "scope" | "recall" | "rerank";

function RetrievalDiagnostics({
  data,
  embeddingModel,
  part,
}: {
  data: RetrievalDiagnosticsData;
  embeddingModel?: string;
  part?: DiagnosticsPart;
}) {
  const candidates = data.candidates ?? [];
  const lists = data.lists ?? [];
  const config = data.config;
  const timings = data.timings ?? {};
  const graph = data.graph;
  // 候选明细在弹窗里看：一页只列六条，页面上不用摊开一张宽表。
  const [candidatesOpen, setCandidatesOpen] = useState(false);
  // 最终返回给回答模型的分片单独看：和候选明细同一个弹窗，只是只列返回的那些。
  const [returnedOpen, setReturnedOpen] = useState(false);
  // 原始排名表：整块收进弹窗，页面上只留一个入口；弹窗里用标签切换每张表。
  const [rankOpen, setRankOpen] = useState(false);
  // 交给重排的候选池单独看：页面上只留一个入口，内容在弹窗里。
  const [poolOpen, setPoolOpen] = useState(false);
  // 图检索留下的关系和去向（放进上下文 / 额度不够没放）：入口在混合检索最后单独一块（关系不进融合），内容在弹窗里。
  const [relationsOpen, setRelationsOpen] = useState(false);
  const contextRelations = data.context_relations;
  const placedRelations = (contextRelations?.items ?? []).filter(
    (item) => item.status === "context",
  ).length;
  // 「被哪几路找到」里的分片数字：点开看这一组具体是哪些分片、各路排第几。
  const [comboOpen, setComboOpen] = useState<string | null>(null);
  // 漏斗里「交给重排」「相关性 ≥ 阈值」「最终返回」三行的数字：点开看这一行具体留下了哪些分片。
  const [funnelStage, setFunnelStage] = useState<string | null>(null);
  const {
    totalHits,
    hitsByMethod,
    passed,
    filtered,
    beyondLimit,
    graphOnly,
    graphOnlyOutOfPool,
    combos,
    rerankPool,
    returnedChunks,
    returned,
    mergedCount,
    poolBreakdown,
    passedChunks,
    graphPoolCount,
    graphPoolMode,
    funnel,
  } = summarizeRetrieval(data);

  // 漏斗里的数字点开：交给重排看候选池，另外两行各自看这一批分片。
  const openFunnelStage = (kind: string) => {
    if (kind === "pool") setPoolOpen(true);
    else setFunnelStage(kind);
  };
  // 多个检索词时用 Q1、Q2 标注每条召回贡献来自哪个检索词；图检索的两张表不按检索词分，不算进去。
  const queries: string[] = [];
  for (const list of lists)
    if (list.method !== "graph" && !queries.includes(list.query))
      queries.push(list.query);
  const methods = config.methods ?? [
    ...new Set(lists.map((list) => list.method)),
  ];
  const textLists = lists.filter((list) => list.method !== "graph");
  const graphLists = lists.filter((list) => list.method === "graph");
  // 图检索那一路的关系：候选明细悬停时说明这一片是通过哪几条关系找到的。
  const graphRelations = new Map<string, string>();
  for (const row of [
    ...(graph?.relation_candidates ?? []),
    ...(graph?.entity_relations ?? []),
    ...(graph?.relation_matches ?? []),
  ])
    graphRelations.set(
      row.relation_id,
      `${row.source} → ${row.category} → ${row.target}\n${row.description ?? ""}${row.evidence ? `\n「${row.evidence}」` : ""}`,
    );
  const scopeSection = (
    <RetrievalScope
      scope={data.scope}
      hasGraph={Boolean(graph)}
      storeLabel={<StackTag kind="store">MySQL</StackTag>}
    />
  );

  // 原始排名表在弹窗里看，页面上只留一个入口。
  const rankingTables = (
    <div className="diag-fold-head">
      <button
        type="button"
        className="link-button"
        onClick={() => setRankOpen(true)}
      >
        原始排名表（{lists.length} 张）
      </button>
      <small>
        每个检索词 × 向量 / 关键词各一张
        {graphLists.length ? "，图检索按实体、关系各一张" : ""}
        ；点开看每张表的分片排名
      </small>
    </div>
  );

  // 点开的排名表在弹窗里看：标签栏并排放每张表，点标签切换下面的表格；
  // 表格框高度固定，超出的行在框里滚，底部翻页。
  // 表格颜色变量在 .diag 上，弹窗不在 .diag 下面，要自己带上。
  // 交给重排的候选池：每片一行，写清楚是哪几路找到的、在各路的排名表里第几。
  // 分数用 RRF 分（这一步的得分），原文按钮点开是伴随浮窗。
  const poolDialog = poolOpen && rerankPool.length > 0 && (
    <CandidateChunksDialog
      open
      title={`交给重排的 ${rerankPool.length} 个分片`}
      lead={`${poolBreakdown}，共 ${rerankPool.length} 个分片`}
      leadNote="按 RRF 得分排；每行写清楚这片是哪几路找到的、在各路的排名表里第几"
      candidates={rerankPool}
      queries={queries}
      relations={graphRelations}
      scoreKind="rrf"
      splitQuota
      rrfK={config.rrf_k}
      fusion={config.fusion}
      onClose={() => setPoolOpen(false)}
    />
  );

  const comboLabel = (key: string) =>
    key
      .split("+")
      .map((method) => METHOD_LABELS[method] ?? method)
      .join(" + ");
  // 组合的名字：表格里那一列和弹窗标题都用它。
  const comboName = (key: string) =>
    key.split("+").length === 3
      ? "三路都找到"
      : key.includes("+")
        ? comboLabel(key)
        : `只有${comboLabel(key)}`;

  // 「被哪几路找到」里点分片数量：这一组具体是哪些分片，每片在各路的排名表里第几。
  const comboGroup = comboOpen ? (combos.get(comboOpen) ?? []) : [];
  const comboByGraphRank =
    comboOpen === "graph" && graphPoolMode && graphOnly > 0;
  const comboDialog = comboOpen && comboGroup.length > 0 && (
    <CandidateChunksDialog
      // 换一组就重新翻到第一页。
      key={comboOpen}
      open
      title={`${comboName(comboOpen)}：${comboGroup.length} 个分片`}
      lead={`这 ${comboGroup.length} 个分片被${comboLabel(comboOpen)}找到`}
      leadNote={
        comboByGraphRank
          ? "按图检索的名次排（不比 RRF 名次），前 " +
            config.graph_pool_size +
            " 个进入重排；点「原文」看分片正文"
          : "按 RRF 得分排；每行写清楚这片是在哪张排名表里第几名，点「原文」看分片正文"
      }
      candidates={[...comboGroup].sort((a, b) =>
        comboByGraphRank
          ? (a.graph_only_rank ?? 0) - (b.graph_only_rank ?? 0)
          : (a.rrf_rank ?? 0) - (b.rrf_rank ?? 0),
      )}
      queries={queries}
      relations={graphRelations}
      scoreKind="rrf"
      rrfK={config.rrf_k}
      fusion={config.fusion}
      onClose={() => setComboOpen(null)}
    />
  );

  const comboOrder = [
    "dense+keyword+graph",
    "dense+keyword",
    "dense+graph",
    "keyword+graph",
    "dense",
    "keyword",
    "graph",
  ];
  // 新记录里只被图找到的分片不参加 RRF 排名，单独一条线显示，融合的组合表里不再列「只有图检索」。
  const splitGraphOnly = graphPoolMode && graphOnly > 0;
  const fusionCombos = comboOrder.filter(
    (key) => combos.has(key) && !(splitGraphOnly && key === "graph"),
  );
  const recallSection = (
    <div className="diag-part">
      <p className="diag-part-lead">
        <strong>
          {queries.length} 个检索词 ×{" "}
          {textLists.length > 0
            ? methods
                .filter((method) => method !== "graph")
                .map((method) => METHOD_LABELS[method] ?? method)
                .join(" + ")
            : "—"}{" "}
          = {textLists.length} 张排名表
          {graph
            ? `，图检索 ${graphLists.length} 张（实体 / 关系）`
            : ""}，共 {lists.length} 张
        </strong>
        <small>
          {graph ? "三" : "两"}路共返回 {totalHits}{" "}
          个分片（同一分片被多路或多个检索词找到时重复计数），去重后{" "}
          {candidates.length} 个
        </small>
        {queries.map((query, index) => (
          <small key={query} className="diag-process-query">
            <em>Q{index + 1}</em>
            {query}
          </small>
        ))}
      </p>
      <div className="diag-modules">
        {methods.includes("dense") && (
          <TextRecall
            method="dense"
            textLists={textLists}
            queries={queries}
            hitCount={hitsByMethod.dense ?? 0}
            time={timings.dense_ms}
            storeLabel={<StackTag kind="store">Milvus</StackTag>}
            modelLabel={
              <StackTag kind="model" variant="embedding">
                {embeddingModel || "向量模型"}
              </StackTag>
            }
          />
        )}
        {methods.includes("keyword") && (
          <TextRecall
            method="keyword"
            textLists={textLists}
            queries={queries}
            hitCount={hitsByMethod.keyword ?? 0}
            time={timings.keyword_ms}
            storeLabel={<StackTag kind="store">Milvus</StackTag>}
            algorithmLabel={<StackTag kind="algo">BM25</StackTag>}
          />
        )}
        {graph && (
          <section className="diag-module diag-module-wide method-graph">
            <header>
              <i className="diag-dot method-graph" />
              <strong>图检索</strong>
              <span>
                {graph.status === "ok"
                  ? `${graph.counts?.chunks ?? 0} 个分片`
                  : graph.status === "skipped"
                    ? "没有走图检索"
                    : "失败"}
                {timings.graph_ms
                  ? ` · ${formatDuration(timings.graph_ms)}`
                  : ""}
              </span>
            </header>
            <small className="diag-module-desc">
              提关键词 →{" "}
              <StackTag kind="model" variant="embedding">
                {embeddingModel || "向量模型"}
              </StackTag>
              按名字、关系描述找相似（<StackTag kind="store">Milvus</StackTag>
              ）→ 取出处分片（一跳）
              {graph.scope.length > 0
                ? `；范围：${graph.scope.map((item) => `${item.title} v${item.number}`).join(" · ")}`
                : ""}
            </small>
            <GraphRetrievalTrace graph={graph} />
          </section>
        )}
      </div>
      {/* 召回之后分三条线（app/tools/search.py）：
          ① RRF 融合：向量、关键词找到的分片按名次合并，图也找到的加上图的名次分，前 rerank_candidates 个进重排；
          ② 只被图找到的分片：不比 RRF 名次，按图检索的名次取前 graph_pool_size 个直接进重排；
          ③ 图谱关系：不进融合，也不进分片重排，按预算直接放进回答上下文。
          旧记录（图检索名额 graph_quota）里图独有分片也比 RRF 名次，仍按一张表显示。 */}
      <div className="diag-fusion">
        <p className="diag-part-lead">
          <strong>
            融合：<StackTag kind="algo">RRF</StackTag>（k={config.rrf_k}
            ）按名次合并，
            {splitGraphOnly
              ? `${candidates.length - graphOnly} 个分片（向量、关键词找到的；图也找到的加上图的名次分），前 ${config.rerank_candidates} 个进入重排`
              : `${candidates.length} 个分片，前 ${config.rerank_candidates} 个进入重排`}
          </strong>
          <small>
            得分 = Σ 1 / ({config.rrf_k} +
            名次)，只看名次不看原始分数；被多路找到的分片更靠前
          </small>
        </p>
        {fusionCombos.length > 0 && (
          <Table className="diag-table diag-table-compact diag-combo">
            <thead>
              <tr>
                <th>序号</th>
                <th>被哪几路找到</th>
                <th title="点分片数量，看这一组具体是哪些分片">分片</th>
              </tr>
            </thead>
            <tbody>
              {fusionCombos.map((key, index) => {
                const group = combos.get(key) ?? [];
                return (
                  <tr
                    key={key}
                    className={key === "graph" ? "is-graph-only" : ""}
                  >
                    <td className="num">{index + 1}</td>
                    <td>{comboName(key)}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="link-button"
                        title={`点开看这 ${group.length} 个分片`}
                        onClick={() => setComboOpen(key)}
                      >
                        {group.length}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {rankingTables}
      </div>
      {splitGraphOnly && (
        <div className="diag-fusion">
          <p className="diag-part-lead">
            <strong>
              只被图找到的：{graphOnly} 个分片不比 RRF 名次，按图检索的名次取前{" "}
              {config.graph_pool_size} 个直接进入重排
            </strong>
            <small>
              图只有一张排名表，向量、关键词每个检索词各一张，只被图找到的分片
              RRF 分天生低，所以单独走这条线
            </small>
          </p>
          <div className="diag-fold-head">
            <button
              type="button"
              className="link-button"
              onClick={() => setComboOpen("graph")}
            >
              只被图找到的 {graphOnly} 个
            </button>
            <small>
              进入重排 {graphPoolCount} 个
              {graphOnlyOutOfPool > 0
                ? `，超过上限没进 ${graphOnlyOutOfPool} 个`
                : ""}
              ；点开看按图名次的顺序
            </small>
          </div>
        </div>
      )}
      {/* 两条线在这里汇合：交给重排的候选池。没做重排就没有这一批，入口不显示。 */}
      {config.reranked && rerankPool.length > 0 && (
        <div className="diag-fold-head">
          <button
            type="button"
            className="link-button"
            onClick={() => setPoolOpen(true)}
          >
            交给重排的 {rerankPool.length} 个
          </button>
          <small>{poolBreakdown}；点开看每片是哪几路找到的、各路排第几</small>
        </div>
      )}
      {contextRelations && contextRelations.items.length > 0 && (
        <div className="diag-fusion">
          <p className="diag-part-lead">
            <strong>
              图谱关系：不进融合，也不进分片重排，直接放入回答上下文
            </strong>
          </p>
          <div className="diag-fold-head">
            <button
              type="button"
              className="link-button"
              onClick={() => setRelationsOpen(true)}
            >
              图检索留下的关系 {contextRelations.items.length} 条
            </button>
            <small>
              {contextRelations.reason
                ? `用来找分片；没有放进上下文：${contextRelations.reason}`
                : `按预算放入上下文 ${placedRelations} 条，额度不够没放 ${contextRelations.items.length - placedRelations} 条。点开看每条关系`}
            </small>
          </div>
        </div>
      )}
    </div>
  );

  const rerankSection = (
    <div className="diag-part">
      <ol className="intent-trace diag-process">
        <li>
          <span className="intent-trace-mark">
            <b>1</b>
          </span>
          <div>
            <strong>重排</strong>：
            {config.reranked ? (
              <>
                RRF 前 {config.rerank_candidates} 个分片
                {graphPoolCount > 0 &&
                  ` + 只被图找到的 ${graphPoolCount} 个（按图检索名次取，上限 ${config.graph_pool_size}）`}
                交给{" "}
                <StackTag kind="model" variant="rerank">
                  {config.rerank_model}
                </StackTag>
                重新打分，重排问题「{config.rerank_query || "当前问题"}」
              </>
            ) : config.rerank_error ? (
              <>重排失败：{config.rerank_error}，最终顺序由 RRF 决定</>
            ) : (
              <>未启用重排，最终顺序由 RRF 决定</>
            )}
            {config.reranked && (
              <small>
                交叉编码器把问题和分片放在一起逐条打分，重排概率 =
                sigmoid(logit)，最终顺序只看重排概率；调用 embedding 服务
                /v1/rerank
              </small>
            )}
          </div>
        </li>
        <li>
          <span className="intent-trace-mark">
            <b>2</b>
          </span>
          <div>
            <strong>过滤</strong>：
            {config.reranked && config.min_score !== null ? (
              <>
                重排概率低于 {formatNumber(config.min_score, 2)} 的去掉{" "}
                {filtered} 个，剩 {passed} 个分片
              </>
            ) : (
              <>
                未做相关性过滤（
                {config.rerank_error
                  ? "重排失败，没有分数"
                  : "没有重排分数或未设置阈值"}
                ）
              </>
            )}
          </div>
        </li>
        <li>
          <span className="intent-trace-mark">
            <b>3</b>
          </span>
          <div>
            <strong>返回</strong>：上限 {config.return_limit} 条来源，返回{" "}
            {returned} 条来源，交给回答模型
            {beyondLimit > 0 && (
              <small>另有 {beyondLimit} 个超过上限，没有返回</small>
            )}
            {mergedCount > 0 && (
              <small>另有 {mergedCount} 个并入父块，不单独成源</small>
            )}
          </div>
        </li>
      </ol>
      <div className="diag-section-title">检索漏斗</div>
      {config.source_selection_mode === "tokens" &&
        config.source_allocation_policy === "relations_first_v1" && (
          <p className="diag-contrib-hint">
            资料预算 {config.source_tokens_used ?? 0} /{" "}
            {config.source_token_budget ?? 0} token： 图谱关系{" "}
            {config.source_graph_relation_count ?? 0} 条、
            {config.source_graph_relation_tokens ?? 0} token； 直接原文{" "}
            {config.source_direct_tokens ?? 0} token；父子扩展{" "}
            {config.source_expansion_tokens ?? 0} token。
            关系优先交付，原文按统一重排结果选择，扩展使用余额。
          </p>
        )}
      {config.source_selection_mode === "tokens" &&
        !config.source_allocation_policy && (
          <p className="diag-contrib-hint">
            图保底 {Math.round((config.source_graph_budget_ratio ?? 0) * 100)}
            %： 上限 {config.source_graph_budget_reserved ??
              0} token，实际使用 {config.source_graph_budget_used ?? 0} token（
            图谱关系 {config.source_graph_relation_count ?? 0} 条、共{" "}
            {config.source_graph_relation_tokens ?? 0} token；只有图找到的分片{" "}
            {config.source_graph_budget_count ?? 0} 片）。
            先放关系，剩下的给只有图检索找到的分片；未用完的份额归还公共预算。
            {!config.reranked && "本次重排未成功，未启用图保底。"}
          </p>
        )}
      <RetrievalFunnel stages={funnel} onOpenStage={openFunnelStage} />
      {/* 候选明细在弹窗里看，页面上只留一个入口。 */}
      <div className="diag-fold-head">
        <button
          type="button"
          className="link-button"
          onClick={() => setCandidatesOpen(true)}
        >
          查看候选明细（{candidates.length} 个）
        </button>
        <small>
          按最终处理顺序排列；悬停查看说明
          {graphOnly > 0 ? `；只有图找到的 ${graphOnly} 个` : ""}
        </small>
      </div>
      {/* 最终过滤后留下的分片：和候选明细一样的内容，只是只列真正返回的那几个。 */}
      {returned > 0 && (
        <div className="diag-fold-head">
          <button
            type="button"
            className="link-button"
            onClick={() => setReturnedOpen(true)}
          >
            查看最终返回（{returned} 个）
          </button>
          <small>
            最终交给回答模型的分片；点开看每片从哪几路找到、分数多少
          </small>
        </div>
      )}
    </div>
  );

  // 弹窗统一放在最后渲染：三个步骤分开显示时，入口在各自步骤里，弹窗本身不依赖当前步骤，
  // 不然从「重排」那步点「交给重排」会开了个没内容的窗。
  const dialogs = (
    <>
      <RankingDialog
        open={rankOpen}
        lists={lists}
        queries={queries}
        rrfK={config.rrf_k}
        graphRelations={graphRelations}
        onClose={() => setRankOpen(false)}
      />
      {poolDialog}
      {relationsOpen && contextRelations && (
        <DetailDialog
          open
          title={`图检索留下的 ${contextRelations.items.length} 条关系`}
          onClose={() => setRelationsOpen(false)}
          size="table"
        >
          <ContextRelationTable
            items={contextRelations.items}
            reason={contextRelations.reason}
          />
        </DetailDialog>
      )}
      {comboDialog}
      {candidatesOpen && (
        <CandidateDetailDialog
          open
          title={`候选明细（${candidates.length} 个）`}
          candidates={candidates}
          minScore={config.min_score}
          queries={queries}
          relations={graphRelations}
          showGraph={Boolean(graph)}
          resetKey={config.rerank_query}
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setCandidatesOpen(false)}
        />
      )}
      {returnedOpen && (
        <CandidateDetailDialog
          open
          title={`最终返回（${returned} 个）`}
          candidates={returnedChunks}
          minScore={config.min_score}
          queries={queries}
          relations={graphRelations}
          showGraph={Boolean(graph)}
          resetKey={config.rerank_query}
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setReturnedOpen(false)}
        />
      )}
      {/* 漏斗里「相关性 ≥ 阈值」这一行点开：过了阈值的具体是哪些分片。 */}
      {funnelStage === "passed" && passedChunks.length > 0 && (
        <CandidateChunksDialog
          key="passed"
          open
          title={`过了相关性阈值的 ${passedChunks.length} 个分片`}
          lead={`重排分不低于 ${formatNumber(config.min_score, 2)} 的 ${passedChunks.length} 个分片`}
          leadNote={`其中 ${beyondLimit} 个超过上限没有返回${
            mergedCount > 0 ? `，${mergedCount} 个并入父块` : ""
          }，${returned} 条成了来源；按重排概率排，点「原文」看分片正文`}
          candidates={passedChunks}
          queries={queries}
          relations={graphRelations}
          scoreKind="rerank"
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setFunnelStage(null)}
        />
      )}
      {/* 漏斗里「最终返回」这一行点开：交给回答模型的具体是哪些来源。 */}
      {funnelStage === "returned" && returnedChunks.length > 0 && (
        <CandidateChunksDialog
          key="returned"
          open
          title={`最终返回的 ${returnedChunks.length} 条来源`}
          lead={`交给回答模型的 ${returnedChunks.length} 条来源`}
          leadNote="按重排概率排；并入父块的分片不单独成源，点「原文」看分片正文"
          candidates={returnedChunks}
          queries={queries}
          relations={graphRelations}
          scoreKind="rerank"
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setFunnelStage(null)}
        />
      )}
    </>
  );

  if (part === "scope")
    return (
      <div className="diag">
        {scopeSection}
        {dialogs}
      </div>
    );
  if (part === "recall")
    return (
      <div className="diag">
        {recallSection}
        {dialogs}
      </div>
    );
  if (part === "rerank")
    return (
      <div className="diag">
        {rerankSection}
        {dialogs}
      </div>
    );
  return (
    <div className="diag">
      {data.scope && (
        <>
          <div className="diag-part-title">
            权限范围
            {timings.scope_ms !== undefined && (
              <small>{formatDuration(timings.scope_ms)}</small>
            )}
          </div>
          {scopeSection}
        </>
      )}
      <div className="diag-part-title">
        混合检索
        {timings.recall_ms !== undefined && (
          <small>{formatDuration(timings.recall_ms)}</small>
        )}
      </div>
      {recallSection}
      <div className="diag-part-title">
        重排与过滤
        {timings.rerank_ms !== undefined && (
          <small>{formatDuration(timings.rerank_ms)}</small>
        )}
      </div>
      {rerankSection}
      {dialogs}
    </div>
  );
}

export default App;
