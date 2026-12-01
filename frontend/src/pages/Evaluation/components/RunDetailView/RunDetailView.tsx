import { useState, type ReactNode } from "react";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { AgentPanel } from "../AgentPanel/AgentPanel";
import { ComparePanel } from "../ComparePanel/ComparePanel";
import { runModes } from "../../utils/evaluationModes";
import { SweepPanel } from "../SweepPanel/SweepPanel";
import { VariantPanel } from "../VariantPanel/VariantPanel";
import { RunDetailSkeleton } from "../RunDetailSkeleton/RunDetailSkeleton";
import { SpecialRunResults } from "../SpecialRunResults/SpecialRunResults";
import { MemoryResults } from "../MemoryResults/MemoryResults";
import { RunConfig } from "../RunConfig/RunConfig";
import { RunStatus } from "../RunStatus/RunStatus";
import type { DetailTab } from "../../utils/reportTabs";
import type { ModeTab } from "../../utils/reportTabs";
import { MODE_TAB_LABELS } from "../../utils/reportTabs";
import { DETAIL_TAB_LABELS } from "../../utils/reportTabs";

// 历次记录先展示表格，只有点击查看后才进入单次评测详情及其二级指标页签。
export function RunDetailView({
  onBack,
  run,
  running,
  detailTab,
  setDetailTab,
  detailCounts,
  renderOverview,
  renderQuestions,
}: {
  onBack: () => void;
  run: EvalRun | null;
  running: string | null;
  detailTab: DetailTab;
  setDetailTab: (tab: DetailTab) => void;
  detailCounts: Record<DetailTab, string | number>;
  renderOverview: (run: EvalRun) => ReactNode;
  renderQuestions: (run: EvalRun) => ReactNode;
}) {
  // 只跑固定流程：和原来一样一层页签。勾了 Agent：第一层是模式（两个都跑时有「对比」并默认打开），
  // 固定流程里再分原来的总览 / 逐题 / 阈值 / 消融；只跑 Agent 时只有 Agent 一页。
  const modes = run ? runModes(run) : ["fixed"];
  const modeTabs: ModeTab[] = !modes.includes("agent")
    ? []
    : modes.includes("fixed")
      ? ["compare", "fixed", "agent"]
      : ["agent"];
  const [modeTab, setModeTab] = useState<ModeTab>("compare");
  const activeMode: ModeTab | null = modeTabs.length
    ? modeTabs.includes(modeTab)
      ? modeTab
      : modeTabs[0]
    : null;
  const showFixed = activeMode === null || activeMode === "fixed";
  const tabs = Object.keys(DETAIL_TAB_LABELS) as DetailTab[];
  const activeTab = detailTab;
  return (
    <div className="ev-detail-view">
      <div className="ev-detail-toolbar">
        <button className="ev-back-button" onClick={onBack}>
          ← 返回历次记录
        </button>
      </div>
      {run && (
        <details>
          <summary>本次运行配置</summary>
          <RunConfig run={run} />
        </details>
      )}
      {run?.kind === "special" ? (
        <div className="ev-body">
          {run.status !== "completed" ? (
            <RunStatus run={run} live={run.id === running} />
          ) : (
            <SpecialRunResults run={run} />
          )}
        </div>
      ) : run?.kind === "memory" ? (
        <div className="ev-body">
          {run.status !== "completed" ? (
            <RunStatus run={run} live={run.id === running} />
          ) : (
            <MemoryResults run={run} />
          )}
        </div>
      ) : (
        <>
          {activeMode && (
            <div
              className="document-detail-tabs ev-tabs ev-detail-tabs"
              role="tablist"
            >
              {modeTabs.map((key) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={activeMode === key}
                  className={activeMode === key ? "active" : ""}
                  onClick={() => setModeTab(key)}
                >
                  {MODE_TAB_LABELS[key]}
                </button>
              ))}
            </div>
          )}
          {showFixed && (
            <div
              className={
                activeMode
                  ? "ev-chips ev-subtabs"
                  : "document-detail-tabs ev-tabs ev-detail-tabs"
              }
              role="tablist"
            >
              {tabs.map((key) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={activeTab === key}
                  className={activeTab === key ? "active" : ""}
                  onClick={() => setDetailTab(key)}
                >
                  {DETAIL_TAB_LABELS[key]}
                  {detailCounts[key] !== "" && <span>{detailCounts[key]}</span>}
                </button>
              ))}
            </div>
          )}
          <div className="ev-body">
            {!run ? (
              <RunDetailSkeleton />
            ) : run.status !== "completed" ? (
              <RunStatus run={run} live={run.id === running} />
            ) : activeMode === "compare" ? (
              <ComparePanel run={run} />
            ) : activeMode === "agent" ? (
              <AgentPanel run={run} />
            ) : activeTab === "overview" ? (
              renderOverview(run)
            ) : activeTab === "questions" ? (
              renderQuestions(run)
            ) : activeTab === "sweep" ? (
              <SweepPanel run={run} />
            ) : (
              <VariantPanel run={run} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
