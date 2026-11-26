import EvalConfigTemplates from "./pages/Evaluation/components/EvalConfigTemplates/EvalConfigTemplates";
import type { EvalConfigTemplate } from "./api";
import { errorText } from "./Toast";
import { type EvalPreludeTurn } from "./api";
import UnifiedEvalLauncher from "./UnifiedEvalLauncher";
import "./EvaluationNotes.css";
import type { EvalScoringGroup } from "./api";
import { useEffect, useState, type ComponentType, type FormEvent } from "react";
import {
  addEvalDatasetItem,
  addEvalDatasetPair,
  compareEvalRuns,
  rerunEvalRun,
  rerunEvalBatch,
  deleteEvalRun,
  generateEvalDatasetItems,
  getEvalDataset,
  getEvalRun,
  listEvalRuns,
  reviewEvalDatasetItem,
  type EvalComparison,
  type EvalDataset,
  type EvalItem,
  type EvalRun,
  type EvalRunBrief,
  type EvalSuite,
  type RetrievalDiagnosticsData,
} from "./api";
import { LoadingSkeleton, SkeletonBlock } from "./LoadingSkeleton";
import Corpus from "./Corpus";
import Regression from "./Regression";
import Special from "./Special";
import "./Special.css";
import BatchReport from "./EvalBatch";
import { RunHistorySkeleton } from "./pages/Evaluation/components/RunHistorySkeleton/RunHistorySkeleton";
import { scopeLabel } from "./pages/Evaluation/utils/runScope";
import type { DetailTab } from "./pages/Evaluation/utils/reportTabs";
import { RunDetailView } from "./pages/Evaluation/components/RunDetailView/RunDetailView";
import { RunHistory } from "./pages/Evaluation/components/RunHistory/RunHistory";
import { Overview } from "./pages/Evaluation/components/Overview/Overview";
import { FilterChips } from "./pages/Evaluation/components/FilterChips/FilterChips";
import { QuestionList } from "./pages/Evaluation/components/QuestionList/QuestionList";
import { DatasetQuestionCard } from "./pages/Evaluation/components/DatasetQuestionCard/DatasetQuestionCard";
import { DatasetPreludeDialog } from "./pages/Evaluation/components/DatasetPreludeDialog/DatasetPreludeDialog";
import { DatasetManualForm } from "./pages/Evaluation/components/DatasetManualForm/DatasetManualForm";
import { DatasetAiForm } from "./pages/Evaluation/components/DatasetAiForm/DatasetAiForm";

export type EvaluationSection =
  | "history"
  | "dataset"
  | "special"
  | "regression"
  | "corpus"
  | "templates";
type TopTab = EvaluationSection; // memory 是以前单独的多轮对话评测，现在并入专项评测集，只用来显示旧记录。

// 评测页面单独成一个文件：App.tsx 已有一千多行且还在频繁修改，评测页面有六个子视图，放在一起会让两边的改动互相冲突。
// 检索诊断面板由 App 以参数传入，直接复用问答页面同一个组件，避免两份实现各自演化。
type ShowToast = (kind: "success" | "error", message: string) => void;
type Props = {
  Diagnostics: ComponentType<{ data: RetrievalDiagnosticsData }>;
  section: EvaluationSection;
  runId?: string;
  // 一次跑多组配置的批次报告，来自地址 /eval/batches/<编号>。
  batchId?: string;
  // 巡检复测集页签里打开的评测集，来自地址 /eval/regression/<编号>。
  setId?: string;
  // 专项评测集页签里打开的专项，来自地址 /eval/special/<编号>。
  suiteId?: string;
  onNavigate: (path: string) => void;
  onToast: ShowToast;
};

const TOP_TAB_LABELS: Record<TopTab, string> = {
  history: "历史评测记录",
  dataset: "调参评测集",
  special: "自建题集",
  regression: "巡检复测集",
  corpus: "评测语料库",
  templates: "评测配置模板",
};
// 操作栏直接解释每个实验开关，用户能在勾选前知道实验目的和会运行的变体。
// 实验组只比第一次检索：用基线同一批检索词，只换检索参数。
const SUITE_DESCRIPTIONS: Record<string, string> = {
  ablation: "每次去掉一种检索组件，看它贡献多少",
  params: "只换候选池大小或多查询融合方式",
};
// 题型筛选说明跟随当前选项变化，帮助用户在题目卡片前理解这一组题检验的能力。
const DATASET_TYPE_DESCRIPTIONS: Record<string, string> = {
  all: "全部题型。",
  事实: "直接问语料里的事实，看能不能找回原文。",
  同义改写: "换个说法问同一件事，看检索能不能认出来。",
  关键词: "短的关键词式问题，看关键词检索。",
  多轮追问: "接着上一轮追问，看能不能补全问题。",
  无法回答: "语料里没有答案，看能不能正确拒答。",
};
// 题目卡片补充每道题的评测目标，避免用户只能看到类型名称却不知道这道题具体在测什么。

// 把"x / y 次检索"拆开解释：总次数 = 题数 × 配置组数（基线 + 勾选的实验组），并指出当前正在跑哪一组。
// 以前只显示 16 / 77，看不出 77 从哪来，也不知道进度条为什么比题数走得慢。
// 后端按"先跑完基线，再依次跑各实验组"的顺序推进，所以用已完成次数除以题数就能算出当前组。
function progressBreakdown(run: EvalRunBrief, suites: EvalSuite[]) {
  const total = run.progress?.total ?? 0;
  if (!total) return "";
  const groups = ["基线（当前线上配置）"];
  const parts: string[] = [];
  for (const suite of suites) {
    if (!run.config.suites.includes(suite.key)) continue;
    parts.push(`${suite.label}（${suite.variants.length} 组）`);
    for (const variant of suite.variants) groups.push(variant);
  }
  const questions = Math.round(total / groups.length);
  const splitLabel = scopeLabel(run.config);
  const groupText = parts.length
    ? `${parts.join("和")}，再加上基线，一共 ${groups.length} 组配置`
    : "只跑基线（当前线上配置），1 组配置";
  const done = run.progress?.done ?? 0;
  const index = Math.min(
    groups.length - 1,
    Math.floor(done / Math.max(1, questions)),
  );
  const current =
    done >= total
      ? ""
      : `；正在运行第 ${index + 1} 组“${groups[index]}”，本组已完成 ${done - index * questions} / ${questions} 题`;
  return `${splitLabel}有 ${questions} 道题；${groupText}；每组配置都要把 ${questions} 道题各检索一遍：${questions} × ${groups.length} = ${total}${current}。`;
}
const TAB_PATHS: Record<TopTab, string> = {
  history: "/eval/runs",
  dataset: "/eval/dataset",
  special: "/eval/special",
  regression: "/eval/regression",
  corpus: "/eval/corpus",
  templates: "/eval/templates",
};

function Evaluation({
  onToast,
  Diagnostics,
  section,
  runId,
  batchId,
  setId,
  suiteId,
  onNavigate,
}: Props) {
  const [chosenTemplate, setChosenTemplate] =
    useState<EvalConfigTemplate | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [runs, setRuns] = useState<EvalRunBrief[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [suites, setSuites] = useState<EvalSuite[]>([]);
  const selectedId = runId ?? null;
  const [run, setRun] = useState<EvalRun | null>(null);
  const [comparison, setComparison] = useState<EvalComparison | null>(null);
  const [dataset, setDataset] = useState<EvalDataset | null>(null);
  const [runsLoading, setRunsLoading] = useState(true);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [error, setError] = useState("");
  // 刷新评测列表时不再自动打开某条记录，让页面首次进入先展示历史表格。
  async function refreshRuns() {
    const data = await listEvalRuns();
    setRuns(data.runs);
    setRunning(data.running);
    setSuites(data.suites);
    return data;
  }

  useEffect(() => {
    refreshRuns()
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setRunsLoading(false));
    getEvalDataset()
      .then(setDataset)
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setDatasetLoading(false));
  }, []);

  // 地址切换时清掉旧记录和页签，详情只由 URL 中的评测 ID 决定。
  useEffect(() => {
    setError("");
    setRun(null);
    setComparison(null);
    setDetailTab("overview");
  }, [section, selectedId]);

  // 有评测在运行时每两秒刷新进度；运行结束后重新读取当前选中的结果。
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      refreshRuns()
        .then((data) => {
          if (!cancelled && !data.running && selectedId) {
            getEvalRun(selectedId)
              .then((data) => {
                if (!cancelled) setRun(data);
              })
              .catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [running, selectedId]);

  // 选中的评测变化时读取完整结果，并自动和上一次同类评测对比。
  useEffect(() => {
    if (!selectedId) {
      setRun(null);
      return;
    }
    let cancelled = false;
    setRun(null);
    setComparison(null);
    getEvalRun(selectedId)
      .then((data) => {
        if (cancelled) return;
        setRun(data);
        if (data.previous_id && data.status === "completed") {
          compareEvalRuns(data.previous_id, data.id)
            .then((result) => {
              if (!cancelled) setComparison(result);
            })
            .catch(() => {
              if (!cancelled) setComparison(null);
            });
        } else {
          setComparison(null);
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, runs.find((item) => item.id === selectedId)?.status]);

  // 删除后刷新历史列表，并清理可能仍指向该记录的详情状态，避免页面继续显示已删除内容。
  // 历史列表「选项 → 重跑」：照这条记录的配置重新发起，打开新记录看进度。
  async function rerunRun(runId: string) {
    try {
      const started = await rerunEvalRun(runId);
      onNavigate(`/eval/runs/${encodeURIComponent(started.id)}`);
      setDetailTab("overview");
      await refreshRuns();
      onToast("success", "已按这条记录的配置重新开始评测。");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  // 历史列表批次行的「重跑」：照这份报告里每组的配置整批重新跑一份，新报告独立，原报告不动。
  async function rerunBatch(batchId: string) {
    try {
      const started = await rerunEvalBatch(batchId);
      onNavigate(`/eval/batches/${encodeURIComponent(started.id)}`);
      await refreshRuns();
      onToast("success", "已按这份报告的配置重新开始评测。");
    } catch (reason) {
      onToast("error", errorText(reason));
    }
  }

  async function removeRun(runId: string) {
    try {
      await deleteEvalRun(runId);
      if (selectedId === runId) {
        onNavigate("/eval/runs");
        setRun(null);
        setComparison(null);
      }
      await refreshRuns();
      onToast("success", "评测记录已删除。");
    } catch (reason) {
      onToast("error", errorText(reason));
      throw reason;
    }
  }

  const runningRun = runs.find((item) => item.id === running) ?? null;
  const questionCount = run?.questions?.length ?? 0;
  const detailCounts: Record<DetailTab, string | number> = {
    overview: "",
    questions: questionCount || "",
    sweep: run?.sweep?.length ? "" : "",
    variants: run?.variants?.length || "",
  };
  return (
    <section className="ev-root">
      <div className="ev-heading">
        <div>
          <h2>评测</h2>
          <p>改动后跑一遍，看指标变好还是变差。</p>
        </div>
      </div>
      <div className="document-detail-tabs ev-tabs ev-top-tabs" role="tablist">
        {(Object.keys(TOP_TAB_LABELS) as TopTab[]).map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={section === key}
            className={section === key ? "active" : ""}
            onClick={() => onNavigate(TAB_PATHS[key])}
          >
            {TOP_TAB_LABELS[key]}
            {(key === "history" || key === "dataset") && (
              <span>
                {key === "history"
                  ? new Set(runs.map((item) => item.batch?.id ?? item.id)).size
                  : (dataset?.reviewed_count ??
                    dataset?.items.filter((item) => item.reviewed === true)
                      .length ??
                    "")}
              </span>
            )}
          </button>
        ))}
      </div>
      {section === "history" && !selectedId && !batchId && (
        <>
          {/* 操作区只属于历史记录，评测集 Tab 保持为题目管理入口。 */}
          <UnifiedEvalLauncher
            initialTemplate={chosenTemplate}
            disabled={false}
            onStarted={(id) => {
              onNavigate(`/eval/batches/${encodeURIComponent(id)}`);
              void refreshRuns();
            }}
          />
        </>
      )}
      {error && <div className="error-banner">{error}</div>}
      {section === "templates" && (
        <EvalConfigTemplates
          onCreate={() => {
            setChosenTemplate(null);
            onNavigate("/eval/runs");
          }}
          onUse={(item) => {
            setChosenTemplate(item);
            onNavigate("/eval/runs");
          }}
        />
      )}
      {section === "templates" ? null : section === "corpus" ? (
        <Corpus onToast={onToast} />
      ) : section === "regression" ? (
        <Regression
          setId={setId ?? null}
          onNavigate={onNavigate}
          onToast={onToast}
        />
      ) : section === "special" ? (
        <Special
          suiteId={suiteId ?? null}
          onNavigate={onNavigate}
          onToast={onToast}
        />
      ) : section === "dataset" ? (
        datasetLoading ? (
          <DatasetSkeleton />
        ) : (
          <DatasetBrowser
            dataset={dataset}
            onToast={onToast}
            onSaved={async () => {
              setDataset(await getEvalDataset());
            }}
          />
        )
      ) : batchId ? (
        <BatchReport
          key={batchId}
          batchId={batchId}
          onBack={() => onNavigate("/eval/runs")}
          onOpenRun={(id) => onNavigate(`/eval/runs/${encodeURIComponent(id)}`)}
        />
      ) : selectedId && error && !run ? (
        <button
          className="ev-back-button"
          onClick={() => onNavigate("/eval/runs")}
        >
          ← 返回历次记录
        </button>
      ) : runsLoading && !selectedId ? (
        <RunHistorySkeleton />
      ) : selectedId ? (
        <RunDetailView
          key={selectedId}
          onBack={() => onNavigate("/eval/runs")}
          run={run?.id === selectedId ? run : null}
          running={running}
          detailTab={detailTab}
          setDetailTab={setDetailTab}
          detailCounts={detailCounts}
          renderOverview={(run) => (
            <Overview run={run} comparison={comparison} />
          )}
          renderQuestions={(run) => (
            <QuestionList run={run} Diagnostics={Diagnostics} />
          )}
        />
      ) : (
        <RunHistory
          runs={runs}
          onOpenBatch={(id) =>
            onNavigate(`/eval/batches/${encodeURIComponent(id)}`)
          }
          onOpen={(id) => {
            onNavigate(`/eval/runs/${encodeURIComponent(id)}`);
            setDetailTab("overview");
          }}
          onNote={(id, note) => {
            setRuns((items) =>
              items.map((item) => (item.id === id ? { ...item, note } : item)),
            );
            setRun((item) => (item?.id === id ? { ...item, note } : item));
          }}
          onDelete={removeRun}
          running={Boolean(running)}
          onRerun={(id) => void rerunRun(id)}
          onRerunBatch={rerunBatch}
        />
      )}
    </section>
  );
}

// 历史评测首次读取时保持表格骨架，避免接口还没返回就显示“还没有评测记录”。
// 选项下面的一句说明；没有要说的就不显示。
function Hint({ text }: { text: string }) {
  if (!text) return null;
  return (
    <span className="ev-option-description is-below ev-hint">
      <span className="ev-info-icon" aria-hidden="true">
        i
      </span>
      {text}
    </span>
  );
}
// 评测集首屏读取期间使用题目卡片占位，加载完成后才显示真正的空集状态。
function DatasetSkeleton() {
  return (
    <LoadingSkeleton className="ev-loading-panel" label="正在加载评测集">
      <div className="ev-skeleton-toolbar">
        <SkeletonBlock className="skeleton-line-long" />
        <SkeletonBlock className="skeleton-button" />
      </div>
      <div className="ev-skeleton-filter">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <SkeletonBlock className="ev-skeleton-question" />
      <SkeletonBlock className="ev-skeleton-question" />
      <SkeletonBlock className="ev-skeleton-question" />
    </LoadingSkeleton>
  );
} // 一道题的检索结论：能回答的题看计分项是否全部出现在最终来源里；无法回答的题看是否正确地没有返回来源。
function DatasetBrowser({
  dataset,
  onToast,
  onSaved,
}: {
  dataset: EvalDataset | null;
  onToast: ShowToast;
  onSaved: () => Promise<void>;
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [splitFilter, setSplitFilter] = useState("all");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [question, setQuestion] = useState("");
  const [paraphraseQuestion, setParaphraseQuestion] = useState("");
  const [questionType, setQuestionType] = useState("事实");
  const [answerable, setAnswerable] = useState(true);
  const [groups, setGroups] = useState<EvalScoringGroup[]>([
    { label: "", targets: [] },
  ]);
  const [referenceAnswer, setReferenceAnswer] = useState("");
  const [questionSplit, setQuestionSplit] = useState("dev");
  const [history, setHistory] = useState("");
  const [prelude, setPrelude] = useState<EvalPreludeTurn[]>([]);
  const [contextTarget, setContextTarget] = useState<EvalItem | null>(null);
  const [contextDraft, setContextDraft] = useState<EvalPreludeTurn[]>([]);
  const [contextSaving, setContextSaving] = useState(false);

  const [aiCount, setAiCount] = useState(1);
  const [aiType, setAiType] = useState("");
  const [aiSplit, setAiSplit] = useState("dev");
  const [saving, setSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [addMode, setAddMode] = useState<"choose" | "manual" | "ai" | null>(
    null,
  );
  if (!dataset) return <DatasetSkeleton />;
  const items = dataset.items;
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.type] = (counts[item.type] ?? 0) + 1;
  const reviewedCount =
    dataset.reviewed_count ??
    items.filter((item) => item.reviewed === true).length;
  const unreviewed = dataset.pending_count ?? items.length - reviewedCount;
  // 筛选按钮的数量只统计其他筛选条件下的交集，避免“已审核 15”但列表实际只有 2 条的错觉。
  function matchesFilterScope(
    item: EvalItem,
    ignored: "type" | "split" | "review" | "none",
  ) {
    if (ignored !== "type" && typeFilter !== "all" && item.type !== typeFilter)
      return false;
    if (
      ignored !== "split" &&
      splitFilter !== "all" &&
      item.split !== splitFilter
    )
      return false;
    if (
      ignored !== "review" &&
      reviewFilter === "pending" &&
      item.reviewed === true
    )
      return false;
    if (
      ignored !== "review" &&
      reviewFilter === "reviewed" &&
      item.reviewed !== true
    )
      return false;
    return true;
  }

  // 生成当前筛选上下文中的数量，保证每组筛选按钮和实际可见列表使用同一套交集口径。
  function countInScope(
    ignored: "type" | "split" | "review",
    predicate: (item: EvalItem) => boolean,
  ) {
    let count = 0;
    for (const item of items) {
      if (matchesFilterScope(item, ignored) && predicate(item)) count += 1;
    }
    return count;
  }

  const typeOptions: [string, string][] = [
    ["all", `全部 ${countInScope("type", () => true)}`],
  ];
  for (const type of dataset.types)
    typeOptions.push([
      type,
      `${type} ${countInScope("type", (item) => item.type === type)}`,
    ]);
  const splitOptions: [string, string][] = [
    ["all", `全部范围 ${countInScope("split", () => true)}`],
    ["dev", `开发集 ${countInScope("split", (item) => item.split === "dev")}`],
    [
      "holdout",
      `留出集 ${countInScope("split", (item) => item.split === "holdout")}`,
    ],
  ];
  const scopedReviewedCount = countInScope(
    "review",
    (item) => item.reviewed === true,
  );
  const scopedPendingCount = countInScope(
    "review",
    (item) => item.reviewed !== true,
  );
  const scopedTotal = scopedReviewedCount + scopedPendingCount;
  const visible = items.filter((item) => matchesFilterScope(item, "none"));

  // 把多行文本转换为非空数组，计分项和追问历史都采用“一行一条”的编辑方式。
  function readLines(value: string) {
    const lines = [];
    for (const line of value.split("\n")) {
      const trimmed = line.trim();
      if (trimmed) lines.push(trimmed);
    }
    return lines;
  }

  // 打开添加题目弹窗时只重置表单流程；操作结果由全局 Toast 短暂提示，避免页面留下旧反馈。
  function openAddDialog() {
    setAddMode("choose");
  }

  // 关闭弹窗只结束当前编辑流程；成功和失败结果统一由 Toast 展示。
  function closeAddDialog() {
    setAddMode(null);
  }

  async function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      if (questionType === "同义改写") {
        await addEvalDatasetPair({
          original_question: question,
          paraphrase_question: paraphraseQuestion,
          answerable,
          evidence: [],
          ...(answerable ? { evidence_groups: groups } : {}),
          reference_answer: referenceAnswer,
          split: questionSplit,
        });
      } else {
        await addEvalDatasetItem({
          question,
          type: questionType,
          answerable,
          evidence: [],
          ...(answerable ? { evidence_groups: groups } : {}),
          reference_answer: referenceAnswer,
          split: questionSplit,
          history: [],
          prelude,
        });
      }
      await onSaved();
      setQuestion("");
      setParaphraseQuestion("");
      setGroups([{ label: "", targets: [] }]);
      setReferenceAnswer("");
      setHistory("");
      setPrelude([]);
      closeAddDialog();
      onToast(
        "success",
        questionType === "同义改写"
          ? "同义改写题对已保存为两条独立题目。"
          : "题目已加入评测集。",
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function submitAi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await generateEvalDatasetItems({
        count: aiCount,
        split: aiSplit,
        type: aiType || null,
      });
      await onSaved();
      closeAddDialog();
      onToast(
        "success",
        `已生成 ${result.items.length} 题，已标记为待人工审核。`,
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(false);
    }
  }

  // 审核按钮只改变审核状态，不改动题目内容；成功后刷新列表，让题目立即进入可评测数量。
  async function reviewItem(itemId: string) {
    if (reviewingId) return;
    setReviewingId(itemId);
    try {
      await reviewEvalDatasetItem(itemId);
      await onSaved();
      onToast("success", `${itemId} 已审核通过，可用于评测。`);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <div>
      <div className="ev-dataset-toolbar">
        {/* 只说明这个评测集是干什么的；题数、审核状态在下面的筛选里已经有了。 */}
        <p className="ev-muted-note">
          改了参数跑一遍，看分数变好还是变差。平时用开发集，定下来后再用留出集确认。
        </p>
        <button
          className="primary-button ev-add-question-button"
          type="button"
          onClick={openAddDialog}
        >
          添加题目
        </button>
      </div>
      {addMode && (
        <div
          className="ev-add-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAddDialog();
          }}
        >
          <div
            className="ev-add-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ev-add-dialog-title"
          >
            <div className="ev-add-modal-header">
              <h3 id="ev-add-dialog-title">
                {addMode === "choose"
                  ? "添加题目"
                  : addMode === "manual"
                    ? "手动添加题目"
                    : "AI 添加题目"}
              </h3>
              <button
                className="ev-modal-close"
                type="button"
                aria-label="关闭"
                onClick={closeAddDialog}
              >
                ×
              </button>
            </div>
            {addMode === "choose" ? (
              <div className="ev-add-choices">
                <button
                  className="ev-add-choice"
                  type="button"
                  onClick={() => setAddMode("manual")}
                >
                  <strong>手动添加</strong>
                  <span>填写问题、计分项、目标分片和标准答案</span>
                </button>
                <button
                  className="ev-add-choice"
                  type="button"
                  onClick={() => setAddMode("ai")}
                >
                  <strong>AI 添加</strong>
                  <span>根据当前语料起草题目，生成后需要人工审核</span>
                </button>
              </div>
            ) : (
              <>
                <button
                  className="ev-modal-back"
                  type="button"
                  onClick={() => setAddMode("choose")}
                >
                  ← 选择添加方式
                </button>
                {addMode === "manual" ? (
                  <DatasetManualForm
                    dataset={dataset}
                    saving={saving}
                    submitManual={submitManual}
                    questionType={questionType}
                    setQuestionType={setQuestionType}
                    questionSplit={questionSplit}
                    setQuestionSplit={setQuestionSplit}
                    question={question}
                    setQuestion={setQuestion}
                    paraphraseQuestion={paraphraseQuestion}
                    setParaphraseQuestion={setParaphraseQuestion}
                    answerable={answerable}
                    setAnswerable={setAnswerable}
                    groups={groups}
                    setGroups={setGroups}
                    referenceAnswer={referenceAnswer}
                    setReferenceAnswer={setReferenceAnswer}
                    prelude={prelude}
                    setPrelude={setPrelude}
                  />
                ) : (
                  <DatasetAiForm
                    dataset={dataset}
                    saving={saving}
                    submitAi={submitAi}
                    aiCount={aiCount}
                    setAiCount={setAiCount}
                    aiType={aiType}
                    setAiType={setAiType}
                    aiSplit={aiSplit}
                    setAiSplit={setAiSplit}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
      <div className="ev-filters" aria-label="评测集筛选">
        <div className="ev-filter-group">
          <legend className="ev-filter-label">题目类型</legend>
          <FilterChips
            value={typeFilter}
            options={typeOptions}
            onChange={setTypeFilter}
          />
        </div>
        <span className="ev-filter-divider" aria-hidden="true" />
        <div className="ev-filter-group">
          <legend className="ev-filter-label">范围</legend>
          <FilterChips
            value={splitFilter}
            options={splitOptions}
            onChange={setSplitFilter}
          />
        </div>
        <span className="ev-filter-divider" aria-hidden="true" />
        <div className="ev-filter-group">
          <legend className="ev-filter-label">审核类型</legend>
          <FilterChips
            value={reviewFilter}
            options={[
              ["all", `全部 ${scopedTotal}`],
              ["pending", `待审核 ${scopedPendingCount}`],
              ["reviewed", `已审核 ${scopedReviewedCount}`],
            ]}
            onChange={setReviewFilter}
          />
        </div>
      </div>
      <p className="ev-filter-help">
        <span className="ev-info-icon" role="img" aria-label="说明">
          i
        </span>
        <span>
          {DATASET_TYPE_DESCRIPTIONS[typeFilter] ??
            DATASET_TYPE_DESCRIPTIONS.all}
        </span>
      </p>
      <div className="ev-dataset">
        {visible.map((item) => (
          <DatasetQuestionCard
            key={item.id}
            item={item}
            reviewingId={reviewingId}
            reviewItem={reviewItem}
            setContextTarget={setContextTarget}
            setContextDraft={setContextDraft}
          />
        ))}
      </div>
      {contextTarget && (
        <DatasetPreludeDialog
          contextTarget={contextTarget}
          contextDraft={contextDraft}
          setContextDraft={setContextDraft}
          contextSaving={contextSaving}
          setContextSaving={setContextSaving}
          setContextTarget={setContextTarget}
          onToast={onToast}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}

export default Evaluation;
