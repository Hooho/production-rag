import { ChunkStageComparison } from "./pages/Evaluation/components/ChunkStageComparison/ChunkStageComparison";
import { QuestionChunkComparison } from "./pages/Evaluation/components/QuestionChunkComparison/QuestionChunkComparison";
import Table from "./Table";
import EvalConfigTemplates from "./pages/Evaluation/components/EvalConfigTemplates/EvalConfigTemplates";
import type { EvalConfigTemplate } from "./api";
import { errorText } from "./Toast";
import EvalPreludeEditor from "./EvalPreludeEditor";
import { saveEvalDatasetPrelude, type EvalPreludeTurn } from "./api";
import UnifiedEvalLauncher from "./UnifiedEvalLauncher";
import "./EvaluationNotes.css";
import { ConfirmPopover } from "./ConfirmPopover";
import { DetailDialog } from "./DetailDialog";
import { ScoringItems } from "./ScoringItems";
import { ScoringItemEditor } from "./ScoringItemEditor";
import { EvidenceTargetTags } from "./EvidenceTargetTags";
import type { EvalScoringGroup } from "./api";
import {
  Fragment,
  useEffect,
  useState,
  type ComponentType,
  type FormEvent,
} from "react";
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
  type EvalComparisonRow,
  type EvalDataset,
  type EvalItem,
  type EvalParaphraseAnalysis,
  type EvalQuestion,
  type EvalRun,
  type EvalRunBrief,
  type EvalSufficiency,
  type EvalSuite,
  type RetrievalDiagnosticsData,
} from "./api";
import { LoadingSkeleton, SkeletonBlock } from "./LoadingSkeleton";
import Corpus from "./Corpus";
import Regression from "./Regression";
import Special from "./Special";
import "./Special.css";
import BatchReport from "./EvalBatch";
import { formatDuration as formatMs } from "./format";
import { SCORE_RULE, bandsText } from "./score";
import { rewriteLabel } from "./AgentEval";
import { HueTag, Tag } from "./Tag";
import { formatPercent } from "./pages/Evaluation/utils/evalMetrics";
import { formatScore } from "./pages/Evaluation/utils/evalMetrics";
import { formatMetric } from "./pages/Evaluation/utils/evalMetrics";
import { metricLabel } from "./pages/Evaluation/utils/evalMetrics";
import { GENERATION_METRIC_EXPLANATIONS } from "./pages/Evaluation/utils/evalMetrics";
import { FLOW_METRIC_EXPLANATIONS } from "./pages/Evaluation/utils/evalMetrics";
import { METRIC_HINTS } from "./pages/Evaluation/utils/evalMetrics";
import { RunHistorySkeleton } from "./pages/Evaluation/components/RunHistorySkeleton/RunHistorySkeleton";
import { SPLIT_LABELS } from "./pages/Evaluation/utils/runScope";
import { scopeLabel } from "./pages/Evaluation/utils/runScope";
import type { DetailTab } from "./pages/Evaluation/utils/reportTabs";
import { RunDetailView } from "./pages/Evaluation/components/RunDetailView/RunDetailView";
import { summarizeHistoryEvidence } from "./pages/Evaluation/utils/historyEvidence";
import { metricSentence } from "./pages/Evaluation/utils/historyEvidence";
import { ChangeTag } from "./pages/Evaluation/components/ChangeTag/ChangeTag";
import { RunHistory } from "./pages/Evaluation/components/RunHistory/RunHistory";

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
const LOST_LABELS: Record<string, { label: string; hint: string }> = {
  recall: {
    label: "未进候选池",
    hint: "计分项没进候选池：查检索词、分块或召回",
  },
  rerank: { label: "重排后掉出前列", hint: "重排把计分项排到了返回数量之外" },
  threshold: {
    label: "被阈值误杀",
    hint: "重排分数低于阈值被丢弃，阈值可能偏高",
  },
};
const EVIDENCE_STATUS: Record<string, string> = {
  returned: "已返回",
  beyond_limit: "超出返回数",
  filtered_low_score: "低于阈值",
  in_pool: "候选池",
  not_in_pool: "未进重排",
  not_recalled: "未召回",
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
const DATASET_TYPE_CARD_DETAILS: Record<string, string> = {
  事实: "能不能找回原文计分项。",
  同义改写: "换了说法还能不能找到。",
  关键词: "靠专有名词能不能找到。",
  多轮追问: "能不能接上上一轮补全问题。",
  无法回答: "应该拒答，不返回误导性来源。",
};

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

const SUFFICIENCY_LABELS: Record<string, string> = {
  sufficient: "资料充分",
  partial: "资料部分充分",
  insufficient: "资料不足",
};

// 统一补充检索结果中的缺失信息格式，兼容历史数据可能保存为字符串或数组的情况。
function sufficiencyMissingText(value: EvalSufficiency["missing"]) {
  if (Array.isArray(value)) return value.join("、");
  return value || "";
}

type SufficiencyStats = {
  observed: number;
  checked: number;
  sufficient: number;
  partial: number;
  insufficient: number;
  retried: number;
  retryQuestions: number;
  retryFinalChunks: number;
};

// 汇总生成评测保存的充分性结论；补充检索后的 chunk 数只统计触发过补检的题，避免和首次检索混在一起。
function summarizeSufficiency(run: EvalRun): SufficiencyStats | null {
  const stats: SufficiencyStats = {
    observed: 0,
    checked: 0,
    sufficient: 0,
    partial: 0,
    insufficient: 0,
    retried: 0,
    retryQuestions: 0,
    retryFinalChunks: 0,
  };
  for (const question of run.questions ?? []) {
    const sufficiency = question.sufficiency;
    if (!sufficiency) continue;
    stats.observed += 1;
    if (!sufficiency.checked) continue;
    stats.checked += 1;
    if (sufficiency.verdict === "sufficient") stats.sufficient += 1;
    if (sufficiency.verdict === "partial") stats.partial += 1;
    if (sufficiency.verdict === "insufficient") stats.insufficient += 1;
    if (sufficiency.retried) {
      stats.retried += 1;
      if (typeof sufficiency.source_count === "number") {
        stats.retryQuestions += 1;
        stats.retryFinalChunks += sufficiency.source_count;
      }
    }
  }
  return stats.observed > 0 ? stats : null;
}

// 根据当前评测的逐题结果生成卡片说明，展示真实 chunk 数量而不是固定示例。
function metricCardDetails(
  metricKey: string,
  run: EvalRun,
  value: number | null | undefined,
) {
  const sentence = metricSentence(
    metricKey,
    summarizeHistoryEvidence(run),
    run.config,
  );
  if (sentence) return [sentence];
  if (metricKey === "score") {
    const bands = (
      run.summary as unknown as { score_bands?: Record<string, number> } | null
    )?.score_bands;
    return bands ? [bandsText(bands), SCORE_RULE] : [SCORE_RULE];
  }
  const explanation =
    GENERATION_METRIC_EXPLANATIONS[metricKey] ??
    FLOW_METRIC_EXPLANATIONS[metricKey] ??
    METRIC_HINTS[metricKey];
  if (
    explanation &&
    ![
      "faithfulness",
      "correctness",
      "refusal_accuracy",
      "citation_validity",
    ].includes(metricKey)
  )
    return [explanation];

  const questions = run.questions ?? [];
  const judgedQuestions: EvalQuestion[] = [];
  for (const question of questions) {
    if (question.judgement) judgedQuestions.push(question);
  }
  if (judgedQuestions.length > 0) {
    if (metricKey === "refusal_accuracy") {
      let correctDecisions = 0;
      for (const question of judgedQuestions) {
        const shouldRefuse = !question.answerable;
        if (question.judgement?.refused === shouldRefuse) correctDecisions += 1;
      }
      return [`${correctDecisions} / ${judgedQuestions.length} 道判断正确`];
    }
    if (
      ["faithfulness", "correctness", "citation_validity"].includes(metricKey)
    ) {
      return [`${judgedQuestions.length} 道题的平均分`];
    }
  }
  if (
    [
      "faithfulness",
      "correctness",
      "refusal_accuracy",
      "citation_validity",
    ].includes(metricKey)
  ) {
    return ["本次评测暂无逐题大模型评审数据。"];
  }
  return ["本次评测暂无逐题数据。"];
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
}
// 单次评测总览：指标卡片、chunk 对比、按题型分组的指标。
function Overview({
  run,
  comparison,
}: {
  run: EvalRun;
  comparison: EvalComparison | null;
}) {
  const summary = run.summary ?? {};
  const changes: Record<string, EvalComparisonRow> = {};
  for (const row of comparison?.metrics ?? []) changes[row.key] = row;
  // 耗时在下方单独的面板里展示（平均、P95、重排最慢），卡片只放质量指标。
  const retrievalKeys = [
    "recall_pool",
    "recall_top",
    "recall_final",
    "mrr_top",
    "false_reject_rate",
    "false_accept_rate",
  ];
  const generationKeys = [
    "faithfulness",
    "correctness",
    "refusal_accuracy",
    "citation_validity",
  ];
  const hasGeneration = run.kind === "generation";
  // 完整检索流程（新记录才有）：第一次检索之后还有充分性判断和补充检索，最终交给模型的资料可能不同。
  const hasFlow = run.config.flow?.name === "full";
  const flowKeys = [
    "score",
    "recall_given_first",
    "recall_given",
    "recall_direct",
    "ext_hit_rate",
    "rescued_count",
    "wrong_clear_rate",
    "right_clear_rate",
    "retry_rate",
  ];
  return (
    <div className="ev-overview">
      {/* 顶部总览只展示本次评测结果，移除重复的历史对比提示；历史对比仍用于耗时变化和历史页。 */}
      {comparison?.settings_diff && comparison.settings_diff.length > 0 && (
        <div className="ev-settings-diff">
          和上一次评测相比，系统参数改过 {comparison.settings_diff.length} 项：
          {comparison.settings_diff
            .map(
              (item) =>
                `${item.key} ${String(item.base)} → ${String(item.target)}`,
            )
            .join("；")}
          。分数变化可能来自参数，而不是代码。
        </div>
      )}
      <div className="ev-section-title">
        {hasFlow ? "第一次检索" : "检索指标"}
        <small>
          {summary.answerable_count ?? 0} 道能回答 ·{" "}
          {summary.unanswerable_count ?? 0} 道无法回答
          {hasFlow ? " · 调参看这里：召回、重排、阈值三个阶段" : ""}
        </small>
      </div>
      <div className="ev-cards">
        {retrievalKeys.map((key) => (
          <MetricCard
            key={key}
            metricKey={key}
            run={run}
            value={summary[key]}
          />
        ))}
      </div>
      {hasFlow && (
        <>
          <div className="ev-section-title">
            完整检索流程
            <small>
              和线上一致：改写 → 检索 → 充分性判断 → 补充检索
              {run.config.flow?.sufficiency
                ? ""
                : " · 充分性判断未启用，最终就是第一次检索的结果"}
            </small>
          </div>
          <div className="ev-cards">
            {flowKeys.map((key) => (
              <MetricCard
                key={key}
                metricKey={key}
                run={run}
                value={summary[key]}
              />
            ))}
          </div>
        </>
      )}
      {hasGeneration && (
        <>
          <div className="ev-section-title">
            生成指标<small>大模型评审，温度 0；评审理由见逐题明细</small>
          </div>
          <div className="ev-cards">
            {generationKeys.map((key) => (
              <MetricCard
                key={key}
                metricKey={key}
                run={run}
                value={summary[key]}
              />
            ))}
          </div>
        </>
      )}
      {(hasGeneration || hasFlow) && <SufficiencySummary run={run} />}
      <div className="ev-overview-grid">
        <div className="ev-panel">
          <div className="ev-section-title">
            chunk 命中对比<small>预设计分项与各阶段实际返回 chunk</small>
          </div>
          <ChunkStageComparison run={run} />
        </div>
        <div className="ev-panel">
          <div className="ev-section-title">
            耗时<small>单题召回 + 重排</small>
          </div>
          <div className="ev-latency">
            <div>
              <span>平均</span>
              <strong>{formatMs(summary.latency_avg_ms)}</strong>
              <ChangeTag
                row={changes.latency_avg_ms}
                metricKey="latency_avg_ms"
              />
            </div>
            <div>
              <span>P95</span>
              <strong>{formatMs(summary.latency_p95_ms)}</strong>
            </div>
            <div>
              <span>重排最慢</span>
              <strong>{formatMs(summary.rerank_max_ms)}</strong>
            </div>
            {hasFlow && (
              <div>
                <span>完整检索平均</span>
                <strong>{formatMs(summary.flow_latency_avg_ms)}</strong>
                <small>含改写、判断和补充检索</small>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="ev-section-title">
        按题目类型<small>整体分数可能掩盖某一类题特别差</small>
      </div>
      <TypeTable run={run} />
    </div>
  );
}

// 指标卡片聚焦当前评测的真实数值和计算说明，避免没有基线时显示无意义的“无对比”占位文字。
function MetricCard({
  metricKey,
  run,
  value,
}: {
  metricKey: string;
  run: EvalRun;
  value: number | null | undefined;
}) {
  const details = metricCardDetails(metricKey, run, value);
  return (
    <div className="ev-card">
      <div className="ev-card-label-row">
        <span className="ev-card-label">{metricLabel(metricKey, run)}</span>
      </div>
      <strong className="ev-card-value">
        {formatMetric(metricKey, value)}
      </strong>
      <div className="ev-card-explanation">
        {details.map((detail) => (
          <span key={detail}>{detail}</span>
        ))}
      </div>
    </div>
  );
}

// 生成评测总览展示资料充分性判断，补充检索后的最终 chunk 单独计数，避免误读为首次检索结果。
function SufficiencySummary({ run }: { run: EvalRun }) {
  const stats = summarizeSufficiency(run);
  if (!stats)
    return (
      <div className="ev-sufficiency-panel">
        <div className="ev-section-title">
          资料充分性<small>本次评测没有保存充分性结果</small>
        </div>
        <p className="ev-muted-note">重新跑一次才有。</p>
      </div>
    );
  const average =
    stats.retryQuestions > 0
      ? (stats.retryFinalChunks / stats.retryQuestions).toFixed(1)
      : "—";
  return (
    <section
      className="ev-sufficiency-panel"
      aria-labelledby="ev-sufficiency-title"
    >
      <div className="ev-section-title" id="ev-sufficiency-title">
        资料充分性
        <small>
          {stats.checked} / {stats.observed} 道题完成判断
        </small>
      </div>
      <div className="ev-sufficiency-grid">
        <div className="ev-sufficiency-stat is-good">
          <span>资料充分</span>
          <strong>{stats.sufficient}</strong>
          <small>现有资料可以回答</small>
        </div>
        <div className="ev-sufficiency-stat is-partial">
          <span>资料部分充分</span>
          <strong>{stats.partial}</strong>
          <small>只能回答问题的一部分</small>
        </div>
        <div className="ev-sufficiency-stat is-bad">
          <span>资料不足</span>
          <strong>{stats.insufficient}</strong>
          <small>最终应拒答</small>
        </div>
        <div className="ev-sufficiency-stat is-retry">
          <span>触发补充检索</span>
          <strong>{stats.retried}</strong>
          <small>道题追加检索</small>
        </div>
        <div className="ev-sufficiency-stat is-chunks">
          <span>补检后最终返回 chunk</span>
          <strong>{stats.retryFinalChunks}</strong>
          <small>
            {stats.retryQuestions > 0
              ? `${stats.retryQuestions} 道题合计 · 平均 ${average} 条`
              : "没有可统计的补检结果"}
          </small>
        </div>
      </div>
      {stats.observed > stats.checked && (
        <p className="ev-sufficiency-note">
          有 {stats.observed - stats.checked}{" "}
          道题没做判断（没开大模型或充分性判断）。
        </p>
      )}
    </section>
  );
}

function TypeTable({ run }: { run: EvalRun }) {
  const byType = run.by_type ?? {};
  const generation = run.kind === "generation";
  const columns = [
    "recall_pool",
    "recall_top",
    "recall_final",
    "mrr_top",
    "false_reject_rate",
    "false_accept_rate",
  ];
  if (generation) columns.push("correctness", "faithfulness");
  // 同义改写的专项结果属于该题型的子项；默认展开，用户主动收起后只保留题型汇总行。
  const [paraphraseExpanded, setParaphraseExpanded] = useState(true);
  const hasParaphrase = Boolean(run.paraphrase);
  const toggleParaphrase = () => setParaphraseExpanded((expanded) => !expanded);
  const paraphrasePanelId = `paraphrase-analysis-${run.id}`;
  return (
    <Table
      containerProps={{ className: "diag-table-wrap" }}
      className="diag-table ev-table"
    >
      <thead>
        <tr>
          <th>题型</th>
          <th className="num">题数</th>
          {columns.map((key) => (
            <th key={key} className="num" title={METRIC_HINTS[key]}>
              {metricLabel(key, run)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Object.entries(byType).map(([type, summary]) => {
          const isParaphrase = type === "同义改写" && hasParaphrase;
          const expanded = isParaphrase && paraphraseExpanded;
          return (
            <Fragment key={type}>
              <tr
                className={isParaphrase ? "ev-type-main-row" : undefined}
                tabIndex={isParaphrase ? 0 : undefined}
                aria-expanded={isParaphrase ? expanded : undefined}
                aria-controls={isParaphrase ? paraphrasePanelId : undefined}
                title={
                  isParaphrase ? "点击展开或收起同义改写专项结果" : undefined
                }
                onClick={isParaphrase ? toggleParaphrase : undefined}
                onKeyDown={
                  isParaphrase
                    ? (event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleParaphrase();
                        }
                      }
                    : undefined
                }
              >
                <td>
                  {isParaphrase && (
                    <span className="ev-type-expand-hint" aria-hidden="true">
                      {expanded ? "▼" : "▶"}
                    </span>
                  )}
                  {type}
                </td>
                <td className="num">{summary.count}</td>
                {columns.map((key) => (
                  <td key={key} className="num">
                    {formatMetric(key, summary[key])}
                  </td>
                ))}
              </tr>
              {expanded && run.paraphrase && (
                <tr id={paraphrasePanelId} className="ev-type-subitem-row">
                  <td colSpan={columns.length + 2}>
                    <ParaphraseAnalysis run={run} analysis={run.paraphrase} />
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </Table>
  );
}

const PARAPHRASE_METRICS = [
  "recall_pool",
  "recall_top",
  "recall_final",
  "mrr_top",
  "false_reject_rate",
  "false_accept_rate",
];

function formatParaphraseDelta(key: string, value: number | null) {
  if (value === null) return "—";
  if (key.startsWith("mrr"))
    return `${value > 0 ? "+" : ""}${value.toFixed(3)}`;
  return `${value > 0 ? "+" : ""}${(value * 100).toFixed(1)} 个百分点`;
}

function paraphraseStatusLabel(status: string) {
  const labels: Record<string, string> = {
    stable: "稳定命中",
    lost: "改写后丢失",
    gained: "改写后改善",
    both_missed: "两者未命中",
  };
  return labels[status] ?? status;
}

// 同义改写专项分析作为题型表的子项展示；这里复用相同指标比较原问题和改写问题。
function ParaphraseAnalysis({
  run,
  analysis,
}: {
  run: EvalRun;
  analysis: EvalParaphraseAnalysis;
}) {
  return (
    <section
      className="ev-paraphrase-analysis"
      aria-labelledby="ev-paraphrase-title"
    >
      <div className="ev-section-title" id="ev-paraphrase-title">
        同义改写对比
        <small>
          {analysis.pair_count} 组题对 · {analysis.question_count} 个独立问题
        </small>
      </div>
      <div className="ev-paraphrase-summary">
        <div>
          <span>过滤后 Recall 改写保持率</span>
          <strong>{formatPercent(analysis.retention.final)}</strong>
          <small>只统计原问题已完整命中的题对</small>
        </div>
        <div>
          <span>原问题过滤后 Recall</span>
          <strong>
            {formatMetric("recall_final", analysis.original.recall_final)}
          </strong>
          <small>作为同义改写的基线</small>
        </div>
        <div>
          <span>改写问题过滤后 Recall</span>
          <strong>
            {formatMetric("recall_final", analysis.paraphrase.recall_final)}
          </strong>
          <small>改写后独立检索结果</small>
        </div>
      </div>
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table ev-paraphrase-table"
      >
        <thead>
          <tr>
            <th>指标</th>
            <th className="num">原问题</th>
            <th className="num">改写问题</th>
            <th className="num">变化</th>
          </tr>
        </thead>
        <tbody>
          {PARAPHRASE_METRICS.map((key) => {
            const metric = analysis.metrics[key];
            return (
              <tr key={key}>
                <td>{metricLabel(key, run)}</td>
                <td className="num">{formatMetric(key, metric?.original)}</td>
                <td className="num">{formatMetric(key, metric?.paraphrase)}</td>
                <td
                  className={`num ${metric?.delta !== null && metric?.delta < 0 ? "ev-paraphrase-negative" : ""}`}
                >
                  {formatParaphraseDelta(key, metric?.delta ?? null)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <details className="ev-paraphrase-details">
        <summary>查看题对明细</summary>
        <div className="ev-paraphrase-pairs">
          {analysis.pairs.map((pair) => (
            <div className="ev-paraphrase-pair" key={pair.pair_id}>
              <div className="ev-paraphrase-pair-head">
                <code>{pair.pair_id}</code>
                <span>{paraphraseStatusLabel(pair.statuses.final)}</span>
              </div>
              <div>
                <small>原问题</small>
                <p>{pair.original.question}</p>
              </div>
              <div>
                <small>改写问题</small>
                <p>{pair.paraphrase.question}</p>
              </div>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

// 一道题的检索结论：能回答的题看计分项是否全部出现在最终来源里；无法回答的题看是否正确地没有返回来源。
function questionVerdict(question: EvalQuestion) {
  if (!question.answerable)
    return question.returned === 0
      ? { key: "good", label: "正确拒绝" }
      : question.cleared
        ? { key: "good", label: "正确清空" }
        : { key: "bad", label: "漏放" };
  // 完整检索流程：按最终交给模型的资料算；被充分性判断清空的单独标出来。
  if (question.cleared) return { key: "bad", label: "被清空" };
  const recall =
    (question.sufficiency ? question.given_recall : null) ??
    question.stages.final.recall ??
    0;
  if (recall >= 1) return { key: "good", label: "命中" };
  if (recall > 0) return { key: "warn", label: "部分命中" };
  return { key: "bad", label: "未命中" };
}

// 逐题明细：命中情况、计分项名次、丢失阶段；无法回答题展开后直接查看被漏放的 chunk。
function QuestionList({
  run,
  Diagnostics,
}: {
  run: EvalRun;
  Diagnostics: Props["Diagnostics"];
}) {
  const questions = run.questions ?? [];
  const [typeFilter, setTypeFilter] = useState("all");
  const [verdictFilter, setVerdictFilter] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  // 每个漏放来源默认只展示三行正文，展开状态按 chunk 独立保存，便于逐条核对内容。
  const [expandedLeaks, setExpandedLeaks] = useState<Record<string, boolean>>(
    {},
  );
  const types: string[] = [];
  for (const question of questions)
    if (!types.includes(question.type)) types.push(question.type);
  const visible = questions.filter((question) => {
    if (typeFilter !== "all" && question.type !== typeFilter) return false;
    const verdict = questionVerdict(question);
    if (verdictFilter === "problem" && verdict.key === "good") return false;
    if (verdictFilter === "good" && verdict.key !== "good") return false;
    return true;
  });
  const topLimit = run.config.return_limit ?? 6;
  return (
    <div>
      <div className="ev-filters">
        <FilterChips
          value={typeFilter}
          options={[
            ["all", "全部题型"],
            ...types.map((type): [string, string] => [type, type]),
          ]}
          onChange={setTypeFilter}
        />
        <FilterChips
          value={verdictFilter}
          options={[
            ["all", "全部结果"],
            ["problem", "只看有问题"],
            ["good", "只看通过"],
          ]}
          onChange={setVerdictFilter}
        />
        <span className="ev-filter-count">
          {visible.length} / {questions.length} 题
        </span>
      </div>
      <div className="ev-question-columns" aria-hidden="true">
        <span>编号</span>
        <span>问题</span>
        <span>检索结果</span>
        <span>计分项位置（RRF / 重排 / 来源）</span>
        <span>丢失阶段</span>
        <span />
      </div>
      <div className="ev-question-list">
        {visible.map((question) => {
          const verdict = questionVerdict(question);
          const open = expanded === question.id;
          const first = question.evidence[0];
          const sourceById = new Map(
            (question.sources ?? []).map((source) => [source.id, source]),
          );
          const leakedChunks = !question.answerable
            ? (question.diagnostics?.candidates ?? [])
                .filter((candidate) => candidate.status === "returned")
                .map((candidate) => ({
                  candidate,
                  source: candidate.source_id
                    ? sourceById.get(candidate.source_id)
                    : undefined,
                }))
            : [];
          return (
            <article
              className={`ev-question ${open ? "is-open" : ""}`}
              key={question.id}
            >
              <button
                className="ev-question-head"
                aria-expanded={open}
                onClick={() => setExpanded(open ? null : question.id)}
              >
                <span className="ev-qid">{question.id}</span>
                <span className="ev-question-text">
                  {question.question}
                  <small>
                    {question.type}
                    {question.evidence_count > 1
                      ? ` · ${question.evidence_count} 个计分项`
                      : ""}
                  </small>
                </span>
                <span className={`ev-verdict is-${verdict.key}`}>
                  <b>
                    {verdict.key === "good"
                      ? "✓"
                      : verdict.key === "warn"
                        ? "◐"
                        : "✕"}
                  </b>
                  {verdict.label}
                </span>
                <span
                  className="ev-rank"
                  title="计分项所在分片：RRF 名次 / 重排名次 / 最终来源编号"
                >
                  {question.answerable
                    ? first
                      ? `RRF ${first.rrf_rank ?? "—"} · 重排 ${first.rerank_rank ?? "—"} · ${first.source_id ?? "未返回"}`
                      : "—"
                    : `返回 ${question.returned} 条`}
                </span>
                <span
                  className="ev-lost"
                  title={
                    question.lost_stage
                      ? LOST_LABELS[question.lost_stage].hint
                      : ""
                  }
                >
                  {question.lost_stage
                    ? LOST_LABELS[question.lost_stage].label
                    : question.answerable
                      ? "—"
                      : question.max_probability === null
                        ? "—"
                        : `最高概率 ${formatScore(question.max_probability, 2)}`}
                </span>
                <span className="collapse-icon">{open ? "−" : "＋"}</span>
              </button>
              {open && (
                <div className="ev-question-body">
                  {question.lost_stage && (
                    <p className="ev-lost-hint">
                      丢失阶段：
                      <strong>{LOST_LABELS[question.lost_stage].label}</strong>
                      。{LOST_LABELS[question.lost_stage].hint}
                    </p>
                  )}
                  <div className="ev-stage-row">
                    {(["pool", "top", "final"] as const).map((stage) => {
                      const label =
                        stage === "pool"
                          ? `召回前 ${run.config.pool_size ?? 20}`
                          : stage === "top"
                            ? `重排前 ${topLimit}`
                            : "阈值过滤后";
                      return (
                        <div key={stage}>
                          <span>{label}</span>
                          <strong>
                            {question.answerable
                              ? formatPercent(question.stages[stage].recall)
                              : "不适用"}
                          </strong>
                          <small>
                            {question.answerable
                              ? question.stages[stage].rank
                                ? `第 ${question.stages[stage].rank} 名`
                                : "未找到"
                              : "无标准计分项，无法计算 Recall"}
                          </small>
                        </div>
                      );
                    })}
                    {question.sufficiency && (
                      <div className={question.cleared ? "is-cleared" : ""}>
                        <span>最终交给模型</span>
                        <strong>
                          {question.answerable
                            ? formatPercent(question.given_recall)
                            : question.cleared
                              ? "已清空"
                              : `${question.sufficiency.source_count ?? question.returned} 段`}
                        </strong>
                        <small>
                          {question.cleared
                            ? "判断为资料不足，来源已清空"
                            : question.sufficiency.retry_used
                              ? "用了补充检索的结果"
                              : question.sufficiency.checked
                                ? "用第一次检索的结果"
                                : "未做充分性判断"}
                          {question.answerable &&
                          question.first_given_recall !== undefined &&
                          question.first_given_recall !== null &&
                          question.first_given_recall !== question.given_recall
                            ? ` · 第一次 ${formatPercent(question.first_given_recall)}`
                            : ""}
                        </small>
                      </div>
                    )}
                    <div>
                      <span>耗时</span>
                      <strong>
                        {formatMs(
                          question.flow_latency_ms ?? question.latency_ms,
                        )}
                      </strong>
                      <small>
                        {question.flow_latency_ms !== undefined &&
                        question.flow_latency_ms !== null
                          ? `检索 ${formatMs(question.latency_ms)} · `
                          : ""}
                        返回 {question.returned} 条来源
                      </small>
                    </div>
                  </div>
                  {!question.answerable && (
                    <div
                      className={`ev-leak-panel ${question.returned > 0 ? "is-leak" : "is-safe"}`}
                    >
                      <div className="ev-section-title">
                        漏放来源
                        <small>
                          {question.returned > 0
                            ? `这道题返回了 ${question.returned} 条来源，以下 chunk 被放行给回答模型`
                            : "没有返回来源，系统正确拒答"}
                        </small>
                      </div>
                      {question.returned === 0 ? (
                        <p className="ev-leak-note">
                          这道题没有来源被交给回答模型，因此不属于漏放。
                        </p>
                      ) : leakedChunks.length === 0 ? (
                        <p className="ev-leak-note">这次没保存分块明细。</p>
                      ) : (
                        <div className="ev-leak-list">
                          {leakedChunks.map(({ candidate, source }) => {
                            const chunkKey = `${question.id}:${candidate.chunk_id}`;
                            const chunkExpanded =
                              expandedLeaks[chunkKey] ?? false;
                            const chunkText = source?.text ?? candidate.preview;
                            return (
                              <div
                                className="ev-leak-chunk"
                                key={candidate.chunk_id}
                              >
                                <div className="ev-leak-chunk-head">
                                  <strong>{candidate.source_id ?? "—"}</strong>
                                  <span>
                                    {candidate.title}
                                    {candidate.heading
                                      ? ` · ${candidate.heading}`
                                      : ""}
                                  </span>
                                  <code title={candidate.chunk_id}>
                                    {candidate.chunk_id}
                                  </code>
                                </div>
                                <p
                                  className={chunkExpanded ? "is-expanded" : ""}
                                >
                                  {chunkText}
                                </p>
                                <button
                                  type="button"
                                  className="ev-leak-toggle"
                                  aria-expanded={chunkExpanded}
                                  onClick={() =>
                                    setExpandedLeaks((items) => ({
                                      ...items,
                                      [chunkKey]: !chunkExpanded,
                                    }))
                                  }
                                >
                                  {chunkExpanded ? "收起" : "展开更多"}
                                  <span aria-hidden="true">
                                    {chunkExpanded ? "↑" : "↓"}
                                  </span>
                                </button>
                                <div className="ev-leak-chunk-meta">
                                  <span>
                                    RRF 第 {candidate.rrf_rank} 名
                                    {candidate.pool_via === "graph" &&
                                      `（只被图找到，按图名次第 ${candidate.graph_only_rank} 进重排）`}
                                  </span>
                                  <span>
                                    重排第 {candidate.rerank_rank ?? "—"} 名
                                  </span>
                                  <span>
                                    概率{" "}
                                    {formatScore(
                                      candidate.rerank_probability,
                                      3,
                                    )}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  {question.answerable && (
                    <QuestionChunkComparison question={question} run={run} />
                  )}
                  {question.evidence.length > 0 && (
                    <div className="ev-evidence-list">
                      {question.evidence.map((evidence, index) => (
                        <div className="ev-evidence" key={index}>
                          <strong>
                            计分项 {index + 1}：
                            {evidence.label || `要点 ${index + 1}`}
                          </strong>
                          <EvidenceTargetTags
                            targets={evidence.targets ?? []}
                            number={index + 1}
                          />
                          <span>
                            {EVIDENCE_STATUS[evidence.status] ??
                              evidence.status}
                          </span>
                          <span>RRF 第 {evidence.rrf_rank ?? "—"} 名</span>
                          <span>重排第 {evidence.rerank_rank ?? "—"} 名</span>
                          <span>
                            概率 {formatScore(evidence.rerank_probability, 3)}
                          </span>
                          <span>来源 {evidence.source_id ?? "—"}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="ev-queries">
                    <span>检索词</span>
                    {question.queries.map((query) => (
                      <code key={query}>{query}</code>
                    ))}
                    <span>重排问题</span>
                    <code>{question.rerank_query}</code>
                    <small>{rewriteLabel(question)}</small>
                  </div>
                  {question.sufficiency && (
                    <SufficiencyReview
                      result={question.sufficiency}
                      question={question}
                    />
                  )}
                  {question.answer !== undefined && (
                    <AnswerReview question={question} />
                  )}
                  {question.diagnostics && (
                    <details className="ev-diagnostics">
                      <summary>
                        检索诊断：每张排名表、RRF 贡献、重排概率和最终去向
                      </summary>
                      <Diagnostics data={question.diagnostics} />
                    </details>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

// 逐题展示充分性判断的原始结论，重点标明是否补检以及补检后实际交给回答模型的 chunk 数。
function SufficiencyReview({
  result,
  question,
}: {
  result: EvalSufficiency;
  question?: EvalQuestion;
}) {
  if (!result.checked)
    return (
      <div className="ev-sufficiency-detail is-unchecked">
        <div className="ev-section-title">
          资料充分性<small>未调用判断模型</small>
        </div>
        <p>本题未执行资料充分性判断，沿用检索结果。</p>
      </div>
    );
  const verdict = result.verdict;
  const missing = sufficiencyMissingText(result.missing);
  return (
    <div className={`ev-sufficiency-detail is-${verdict ?? "unchecked"}`}>
      <div className="ev-section-title">
        资料充分性
        <small>
          和线上同一套判断{result.calls ? ` · 判断 ${result.calls} 次` : ""}
        </small>
      </div>
      <div className="ev-sufficiency-detail-grid">
        <div>
          <span>判断结论</span>
          <strong>{verdict ? SUFFICIENCY_LABELS[verdict] : "未判定"}</strong>
        </div>
        <div>
          <span>补充检索</span>
          <strong>{result.retried ? "已触发" : "未触发"}</strong>
          <small>
            {result.retry_query
              ? `检索词：${result.retry_query}`
              : "第一次检索后未追加检索"}
            {question?.retry
              ? ` · 返回 ${question.retry.returned} 段${question.answerable ? `，命中 ${formatPercent(question.retry.given_recall)}` : ""} · ${question.retry.used ? "采用了" : "没变好，沿用第一次的"}`
              : ""}
          </small>
        </div>
        <div>
          <span>最终返回 chunk</span>
          <strong>{result.source_count ?? "—"}</strong>
          <small>
            {result.refused
              ? "资料不足，来源已清空并拒答"
              : "交给回答模型的最终来源数量"}
          </small>
        </div>
      </div>
      {missing && <p className="ev-sufficiency-missing">缺少：{missing}</p>}
    </div>
  );
}

// 生成的回答和评审结果，附评审理由便于人工抽查。
function AnswerReview({ question }: { question: EvalQuestion }) {
  const judgement = question.judgement;
  return (
    <div className="ev-answer">
      <div className="ev-section-title">
        生成的回答
        {judgement && (
          <small>
            {judgement.judge === "rule" ? "固定拒答，按规则判定" : "大模型评审"}
            {judgement.refused ? " · 拒答" : ""}
          </small>
        )}
      </div>
      <p className="ev-answer-text">{question.answer}</p>
      {judgement && (
        <div className="ev-judge-grid">
          <div>
            <span>忠实度</span>
            <strong>{formatScore(judgement.faithfulness, 1)}</strong>
            <small>{judgement.faithfulness_reason}</small>
          </div>
          <div>
            <span>正确性</span>
            <strong>{formatScore(judgement.correctness, 1)}</strong>
            <small>{judgement.correctness_reason}</small>
          </div>
          <div>
            <span>引用有效性</span>
            <strong>{formatScore(judgement.citation, 1)}</strong>
            <small>{judgement.citation_reason}</small>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChips({
  value,
  options,
  onChange,
}: {
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <div className="ev-chips" role="group">
      {options.map(([key, label]) => (
        <button
          key={key}
          className={value === key ? "active" : ""}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
} // 评测集管理：浏览题目之外，提供手动录入和 AI 起草入口，生成题目默认标记为待审核。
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
                  <form
                    className="ev-dataset-form ev-modal-form"
                    onSubmit={(event) => void submitManual(event)}
                  >
                    <div className="ev-form-grid">
                      <label className="ev-form-field">
                        题型
                        <select
                          value={questionType}
                          onChange={(event) =>
                            setQuestionType(event.target.value)
                          }
                        >
                          {dataset.types.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="ev-form-field">
                        题目范围
                        <select
                          value={questionSplit}
                          onChange={(event) =>
                            setQuestionSplit(event.target.value)
                          }
                        >
                          <option value="dev">开发集</option>
                          <option value="holdout">留出集</option>
                        </select>
                      </label>
                    </div>
                    {questionType === "同义改写" ? (
                      <>
                        <p className="ev-form-note ev-paraphrase-form-note">
                          保存为两道题，共用答案和计分项。
                        </p>
                        <label className="ev-form-field ev-form-wide">
                          问题 1（原问题）
                          <input
                            value={question}
                            onChange={(event) =>
                              setQuestion(event.target.value)
                            }
                            placeholder="填写原始问法"
                            required
                          />
                        </label>
                        <label className="ev-form-field ev-form-wide">
                          问题 2（同义改写）
                          <input
                            value={paraphraseQuestion}
                            onChange={(event) =>
                              setParaphraseQuestion(event.target.value)
                            }
                            placeholder="换一种说法询问同一事实"
                            required
                          />
                        </label>
                      </>
                    ) : (
                      <label className="ev-form-field ev-form-wide">
                        问题
                        <input
                          value={question}
                          onChange={(event) => setQuestion(event.target.value)}
                          placeholder="例如：耳机保修多久？"
                          required
                        />
                      </label>
                    )}
                    <label className="ev-form-check">
                      <input
                        type="checkbox"
                        checked={answerable}
                        onChange={(event) =>
                          setAnswerable(event.target.checked)
                        }
                      />
                      可回答题
                    </label>
                    {answerable ? (
                      <div className="ev-form-field ev-form-wide">
                        <span>计分项</span>
                        <ScoringItemEditor
                          groups={groups}
                          onChange={setGroups}
                        />
                      </div>
                    ) : (
                      <p className="ev-form-note">
                        无法回答题不设置目标分片，评估系统能否正确拒答。
                      </p>
                    )}
                    <label className="ev-form-field ev-form-wide">
                      标准答案
                      <textarea
                        value={referenceAnswer}
                        onChange={(event) =>
                          setReferenceAnswer(event.target.value)
                        }
                        placeholder="回答应包含的事实或拒答说明"
                        rows={3}
                        required
                      />
                    </label>
                    <EvalPreludeEditor value={prelude} onChange={setPrelude} />
                    <button
                      className="primary-button ev-form-submit"
                      type="submit"
                      disabled={
                        saving ||
                        prelude.some((turn) => !turn.confirmed) ||
                        (answerable &&
                          (!groups.length ||
                            groups.some(
                              (group) =>
                                !group.label.trim() || !group.targets.length,
                            )))
                      }
                    >
                      {saving ? "保存中…" : "加入评测集"}
                    </button>
                  </form>
                ) : (
                  <form
                    className="ev-dataset-form ev-modal-form"
                    onSubmit={(event) => void submitAi(event)}
                  >
                    <p className="ev-form-note">
                      按语料起草题目、计分项和答案，生成后要人工审核。
                    </p>
                    <div className="ev-form-grid">
                      <label className="ev-form-field">
                        生成数量
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={aiCount}
                          onChange={(event) =>
                            setAiCount(Number(event.target.value))
                          }
                        />
                      </label>
                      <label className="ev-form-field">
                        题型
                        <select
                          value={aiType}
                          onChange={(event) => setAiType(event.target.value)}
                        >
                          <option value="">混合题型</option>
                          {dataset.types.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="ev-form-field">
                        题目范围
                        <select
                          value={aiSplit}
                          onChange={(event) => setAiSplit(event.target.value)}
                        >
                          <option value="dev">开发集</option>
                          <option value="holdout">留出集</option>
                        </select>
                      </label>
                    </div>
                    <button
                      className="primary-button ev-form-submit"
                      type="submit"
                      disabled={saving}
                    >
                      {saving ? "生成中…" : "AI 生成并加入"}
                    </button>
                  </form>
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
          <article className="ev-item" key={item.id}>
            <div className="ev-item-head">
              <span className="ev-qid">{item.id}</span>
              <span className="tag-row">
                <HueTag label={item.type} size="sm" />
                {item.pair_id && (
                  <Tag size="sm" tone="info" outline>
                    {item.pair_id} ·{" "}
                    {item.pair_role === "original" ? "原问题" : "改写问题"}
                  </Tag>
                )}
                <Tag size="sm" outline plain>
                  {item.answerable ? "可回答" : "无法回答"}
                </Tag>
                <Tag size="sm" outline plain>
                  {SPLIT_LABELS[item.split] ?? item.split}
                </Tag>
                {item.reviewed !== true ? (
                  <Tag size="sm" dot tone="warning">
                    待人工审核
                  </Tag>
                ) : (
                  <Tag size="sm" dot tone="success">
                    已审核
                  </Tag>
                )}
              </span>
            </div>
            <div className="ev-item-purpose">
              <span>评测目标</span>
              <p>
                {DATASET_TYPE_CARD_DETAILS[item.type] ??
                  "检验系统能否从语料中找回与问题相关的计分项。"}
              </p>
            </div>
            {item.history && item.history.length > 0 && (
              <div className="ev-item-context">
                <span>对话上下文 · 第 {item.history.length + 1} 轮</span>
                <p>{item.history.join(" → ")}</p>
              </div>
            )}
            {item.prelude?.length ? (
              <details>
                <summary>已确认前置对话（{item.prelude.length} 轮）</summary>
                {item.prelude.map((turn, index) => (
                  <div key={index}>
                    <p>问：{turn.question}</p>
                    <p>答：{turn.answer}</p>
                  </div>
                ))}
              </details>
            ) : null}
            <button
              type="button"
              className="secondary-button button-sm"
              onClick={() => {
                setContextTarget(item);
                setContextDraft(
                  structuredClone(
                    item.prelude ??
                      (item.history ?? []).map((question) => ({
                        question,
                        answer: "",
                        confirmed: false,
                      })),
                  ),
                );
              }}
            >
              编辑前置对话
            </button>
            <h4>问题：{item.question}</h4>
            {item.answerable ? (
              <ScoringItems items={item.evidence_groups ?? []} />
            ) : (
              <p className="ev-muted">无法回答题，不设置计分分片。</p>
            )}
            <div className="ev-item-answer">
              <span>标准答案（给AI参考判断）</span>
              <p>{item.reference_answer}</p>
            </div>
            {/* 审核按钮放在题目底部的独立操作栏，和状态标签分离，避免用户误以为标签可以点击。 */}
            {item.reviewed !== true && (
              <div className="ev-item-actions" aria-label="题目操作">
                <span className="ev-item-actions-label">操作</span>
                <button
                  className="ev-review-button"
                  type="button"
                  disabled={reviewingId === item.id}
                  onClick={() => void reviewItem(item.id)}
                >
                  {reviewingId === item.id ? "审核中…" : "审核通过"}
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
      {contextTarget && (
        <DetailDialog
          open
          title={`前置对话 · ${contextTarget.id}`}
          onClose={() => {
            if (contextSaving) return;
            if (
              JSON.stringify(contextDraft) !==
              JSON.stringify(contextTarget.prelude ?? [])
            ) {
              onToast("error", "前置对话尚未保存，请保存或点击取消放弃修改。");
              return;
            }
            setContextTarget(null);
          }}
        >
          <p>{contextTarget.question}</p>
          <EvalPreludeEditor value={contextDraft} onChange={setContextDraft} />
          <div className="rg-buttons">
            <ConfirmPopover
              when={
                JSON.stringify(contextDraft) !==
                JSON.stringify(contextTarget.prelude ?? [])
              }
              message="当前前置问答的未保存修改将丢失。"
              confirmText="放弃修改"
              onConfirm={() => setContextTarget(null)}
            >
              <button
                type="button"
                className="secondary-button"
                disabled={contextSaving}
              >
                取消
              </button>
            </ConfirmPopover>
            <button
              type="button"
              className={`primary-button${contextSaving ? " is-loading" : ""}`}
              disabled={
                contextSaving ||
                contextDraft.some((turn) => !turn.confirmed) ||
                (contextTarget.type === "多轮追问" && !contextDraft.length)
              }
              onClick={async () => {
                setContextSaving(true);
                try {
                  await saveEvalDatasetPrelude(contextTarget.id, contextDraft);
                  await onSaved();
                  setContextTarget(null);
                  onToast("success", "前置对话已保存");
                } catch (reason) {
                  onToast("error", errorText(reason));
                } finally {
                  setContextSaving(false);
                }
              }}
            >
              保存
            </button>
          </div>
        </DetailDialog>
      )}
    </div>
  );
}

export default Evaluation;
