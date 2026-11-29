import type { Dispatch, SetStateAction } from "react";
import { HistoryExpandedMetrics } from "../HistoryExpandedMetrics/HistoryExpandedMetrics";
import { HistoryBatchRow } from "../HistoryBatchRow/HistoryBatchRow";
import { HistoryRunActions } from "../HistoryRunActions/HistoryRunActions";
import { formatTime, KIND_LABELS } from "../../utils/historyDisplay";
import Table from "../../../../components/Table/Table";
import { Fragment } from "react";
import type { EvalRunBrief } from "../../../../types/api/evalRuns";
import { paramsSummary } from "../../utils/evaluationParams";
import {
  durationTitle,
  formatDuration as formatMs,
} from "../../../../utils/format";
import { runModes } from "../../utils/evaluationModes";
import { HueTag } from "../HueTag/HueTag";
import { Tag } from "../../../../components/Tag/Tag";
import { runStatus } from "../../../../utils/tags";
import { FLOW_METRIC_EXPLANATIONS } from "../../utils/evalMetrics";
import { METRIC_HINTS } from "../../utils/evalMetrics";
import { runResult } from "../../utils/runHistory";
import { settingsChanges } from "../../utils/runHistory";
import { scopeLabel } from "../../utils/runScope";
import { metricSentence } from "../../utils/historyEvidence";
import { historyEvidenceStats } from "../../utils/historyEvidence";

// 根据已完成和总检索次数计算进度百分比。
function progressPercent(run: EvalRunBrief) {
  if (!run.progress || !run.progress.total) return 0;
  return Math.round((run.progress.done / run.progress.total) * 100);
}

export function RunHistoryTable({
  runs,
  historyRows,
  picked,
  expandedMetricRuns,
  running,
  deletingId,
  rerunningId,
  setDeletingId,
  setRerunningId,
  setPicked,
  onOpenBatch,
  onRerunBatch,
  onDelete,
  onOpen,
  onRerun,
  remove,
  toggle,
  toggleMetrics,
  editNote,
}: {
  runs: EvalRunBrief[];
  historyRows: EvalRunBrief[];
  picked: string[];
  expandedMetricRuns: string[];
  running: boolean;
  deletingId: string | null;
  rerunningId: string | null;
  setDeletingId: (id: string | null) => void;
  setRerunningId: (id: string | null) => void;
  setPicked: Dispatch<SetStateAction<string[]>>;
  onOpenBatch: (id: string) => void;
  onRerunBatch: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpen: (id: string) => void;
  onRerun: (id: string) => void;
  remove: (item: EvalRunBrief) => Promise<void>;
  toggle: (id: string) => void;
  toggleMetrics: (id: string) => void;
  editNote: (item: EvalRunBrief) => void;
}) {
  return (
    <Table
      containerProps={{ className: "diag-table-wrap ev-history-table-wrap" }}
      className="diag-table ev-table ev-history-table"
    >
      {/* 历史记录只保留运行结果相关字段；提交号属于构建元数据，移除后给题数、配置和状态留出空间。 */}
      <thead>
        <tr>
          <th>对比</th>
          <th>时间</th>
          <th>类型</th>
          <th>范围</th>
          <th>题数</th>
          <th>结果</th>
          <th>备注</th>
          <th>耗时</th>
          <th>状态</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {historyRows.map((item) => {
          const onEditNote = () => editNote(item);
          if (item.batch)
            return (
              <HistoryBatchRow
                key={item.batch.id}
                item={item}
                runs={runs}
                running={running}
                deletingId={deletingId}
                rerunningId={rerunningId}
                setDeletingId={setDeletingId}
                setRerunningId={setRerunningId}
                setPicked={setPicked}
                onOpenBatch={onOpenBatch}
                onRerunBatch={onRerunBatch}
                onDelete={onDelete}
                onEditNote={onEditNote}
              />
            );
          const metricsExpanded = expandedMetricRuns.includes(item.id);
          // 指标说明所需统计已随历史列表返回，展开行只做本地渲染，不再触发逐条详情请求。
          const stats = historyEvidenceStats(item.history_metrics);
          // 指标卡片下面的一句说明，和详情页总览同一套（metricSentence）；旧记录没有逐题统计时退回通用说明。
          const sentence = (key: string) =>
            metricSentence(key, stats, item.config) ??
            METRIC_HINTS[key] ??
            FLOW_METRIC_EXPLANATIONS[key] ??
            "—";
          return (
            <Fragment key={item.id}>
              <tr
                className={`ev-history-main-row ${picked.includes(item.id) ? "is-current" : ""}`}
                tabIndex={0}
                aria-expanded={metricsExpanded}
                aria-controls={`history-metrics-${item.id}`}
                title="点击展开或收起指标"
                onClick={() => toggleMetrics(item.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    toggleMetrics(item.id);
                  }
                }}
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={`选择 ${item.id}`}
                    checked={picked.includes(item.id)}
                    disabled={item.status !== "completed"}
                    onClick={(event) => event.stopPropagation()}
                    onChange={() => toggle(item.id)}
                  />
                </td>
                <td className="ev-history-time">{formatTime(item.created)}</td>
                <td>
                  <span className="tag-row">
                    <HueTag label={KIND_LABELS[item.kind]} />
                    {(item.kind === "retrieval" || item.kind === "special") &&
                      runModes(item).includes("agent") &&
                      runModes(item).map((mode) => (
                        <HueTag
                          key={mode}
                          label={mode === "agent" ? "Agent" : "固定流程"}
                        />
                      ))}
                  </span>
                </td>
                <td>
                  {item.kind === "special"
                    ? (item.config.special?.suites ?? [])
                        .map((suite) => suite.name)
                        .join("、")
                    : scopeLabel(item.config)}
                </td>
                <td className="num ev-history-number">
                  {item.kind === "special"
                    ? (item.summary?.count ?? "—")
                    : (item.config.dataset_size ?? "—")}
                </td>
                {/* 结果列：每次最主要的那个数；参数平时不变，只在和上一次同类评测不一样时标「参数改过」，鼠标放上去看改了什么。 */}
                <td className="ev-result-cell">
                  <span className="tag-row">
                    <span>{runResult(item)}</span>
                    {(() => {
                      const changes = settingsChanges(item, runs);
                      return (
                        changes.length > 0 && (
                          <Tag
                            size="sm"
                            tone="warning"
                            title={`和上一次同一种评测比：\n${changes.join("\n")}`}
                          >
                            参数改过
                          </Tag>
                        )
                      );
                    })()}
                    {paramsSummary(item.params).length > 0 && (
                      <Tag
                        size="sm"
                        tone="info"
                        title={`这次评测单独指定的参数：\n${paramsSummary(item.params).join("\n")}`}
                      >
                        自定义参数
                      </Tag>
                    )}
                  </span>
                </td>
                <td className="ev-history-note-cell">
                  <span title={item.note || ""}>{item.note || "—"}</span>
                </td>
                <td
                  className="num ev-history-latency"
                  title={durationTitle(
                    item.summary?.flow_latency_avg_ms ??
                      item.summary?.latency_avg_ms ??
                      item.summary?.agent_latency_avg_ms,
                  )}
                >
                  {formatMs(
                    item.summary?.flow_latency_avg_ms ??
                      item.summary?.latency_avg_ms ??
                      item.summary?.agent_latency_avg_ms,
                  )}
                </td>
                <td>
                  <span className="tag-row">
                    <Tag dot tone={runStatus(item.status).tone}>
                      {runStatus(item.status).label}
                      {item.status === "running"
                        ? ` ${progressPercent(item)}%`
                        : ""}
                    </Tag>
                  </span>
                </td>
                <td>
                  <HistoryRunActions
                    item={item}
                    running={running}
                    deletingId={deletingId}
                    metricsExpanded={metricsExpanded}
                    onEditNote={onEditNote}
                    onRerun={onRerun}
                    toggleMetrics={toggleMetrics}
                    onOpen={onOpen}
                    remove={remove}
                  />
                </td>
              </tr>
              {metricsExpanded && (
                <HistoryExpandedMetrics
                  item={item}
                  sentence={sentence}
                  metricHint={(key) =>
                    metricSentence(key, stats, item.config) ?? undefined
                  }
                />
              )}
            </Fragment>
          );
        })}
      </tbody>
    </Table>
  );
}
