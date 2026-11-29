import { ChunkStageComparison } from "../ChunkStageComparison/ChunkStageComparison";
import type {
  EvalComparison,
  EvalComparisonRow,
  EvalRun,
} from "../../../../types/api/evalRuns";
import { formatDuration as formatMs } from "../../../../utils/format";
import { ChangeTag } from "../ChangeTag/ChangeTag";
import { MetricCard } from "../MetricCard/MetricCard";
import { SufficiencySummary } from "../SufficiencySummary/SufficiencySummary";
import { TypeTable } from "../TypeTable/TypeTable";

// 单次评测总览：指标卡片、chunk 对比、按题型分组的指标。
export function Overview({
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
