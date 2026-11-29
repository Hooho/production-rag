import { DatasetBrowser } from "./components/DatasetBrowser/DatasetBrowser";
import EvalConfigTemplates from "./components/EvalConfigTemplates/EvalConfigTemplates";
import UnifiedEvalLauncher from "./components/UnifiedEvalLauncher/UnifiedEvalLauncher";
import "./styles/EvaluationNotes.css";
import { type ComponentType } from "react";
import { getEvalDataset } from "../../dao/evalDataset";
import type { EvalRunBrief, EvalSuite } from "../../dao/evalRuns";
import type { RetrievalDiagnosticsData } from "../../dao/retrievalTypes";
import Corpus from "./components/Corpus/Corpus";
import Regression from "./components/Regression/Regression";
import Special from "./components/Special/Special";
import "./components/Special/Special.css";
import BatchReport from "./components/BatchReport/BatchReport";
import { RunHistorySkeleton } from "./components/RunHistorySkeleton/RunHistorySkeleton";
import { scopeLabel } from "./utils/runScope";
import { RunDetailView } from "./components/RunDetailView/RunDetailView";
import { RunHistory } from "./components/RunHistory/RunHistory";
import { Overview } from "./components/Overview/Overview";
import { QuestionList } from "./components/QuestionList/QuestionList";
import { DatasetSkeleton } from "./components/DatasetSkeleton/DatasetSkeleton";
import { useEvaluation } from "./hooks/useEvaluation";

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
  const {
    chosenTemplate,
    setChosenTemplate,
    detailTab,
    setDetailTab,
    runs,
    setRuns,
    running,
    suites,
    selectedId,
    run,
    setRun,
    comparison,
    dataset,
    setDataset,
    runsLoading,
    datasetLoading,
    error,
    refreshRuns,
    rerunRun,
    rerunBatch,
    removeRun,
    runningRun,
    detailCounts,
  } = useEvaluation({ onToast, section, runId, onNavigate });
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
export default Evaluation;
