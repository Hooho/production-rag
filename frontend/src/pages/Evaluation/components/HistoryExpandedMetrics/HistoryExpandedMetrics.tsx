import type { EvalMode } from "../../../../types/api/evalAgentResults";
import type { EvalRunBrief } from "../../../../types/api/evalRuns";
import { runModes } from "../../utils/evaluationModes";
import { SCORE_RULE, formatPoints } from "../../utils/score";
import { runStatus } from "../../../../utils/tags";
import { formatMetric, formatPercent } from "../../utils/evalMetrics";
import { HistoryMetric } from "../HistoryMetric/HistoryMetric";

export function HistoryExpandedMetrics({
  item,
  sentence,
  metricHint,
}: {
  item: EvalRunBrief;
  sentence: (key: string) => string | undefined;
  metricHint: (key: string) => string | undefined;
}) {
  return (
    <>
      {item.kind === "special" && (
        <tr
          id={`history-metrics-${item.id}`}
          className="ev-history-metrics-row"
        >
          <td colSpan={10}>
            <div className="ev-history-metrics-panel">
              <div className="ev-history-metrics-heading">各专项结果</div>
              <div className="ev-history-metrics-grid">
                {Object.entries(
                  (
                    item.summary as unknown as {
                      suites?: Record<
                        string,
                        {
                          name: string;
                          count: number;
                          passed: number;
                          modes?: EvalMode[];
                          agent_passed?: number | null;
                          fixed_score?: number | null;
                          agent_score?: number | null;
                        }
                      >;
                    } | null
                  )?.suites ?? {},
                ).map(([key, entry]) => {
                  const agentOnly =
                    (entry.modes ?? []).length === 1 &&
                    entry.modes?.[0] === "agent";
                  const both =
                    (entry.modes ?? []).includes("agent") && !agentOnly;
                  return (
                    <HistoryMetric
                      key={key}
                      label={entry.name}
                      value={
                        both ? (
                          <span className="ev-metric-pair">
                            <span>
                              <small>固定流程</small>
                              {entry.passed} / {entry.count}
                              {entry.fixed_score !== undefined &&
                              entry.fixed_score !== null
                                ? ` · ${formatPoints(entry.fixed_score)}`
                                : ""}
                            </span>
                            <span>
                              <small>Agent</small>
                              {entry.agent_passed ?? 0} / {entry.count}
                              {entry.agent_score !== undefined &&
                              entry.agent_score !== null
                                ? ` · ${formatPoints(entry.agent_score)}`
                                : ""}
                            </span>
                          </span>
                        ) : (
                          `${entry.passed} / ${entry.count}${(agentOnly ? entry.agent_score : entry.fixed_score) !== undefined && (agentOnly ? entry.agent_score : entry.fixed_score) !== null ? ` · ${formatPoints(agentOnly ? entry.agent_score : entry.fixed_score)}` : ""}`
                        )
                      }
                      hint={`${entry.count} 道题里，通过的题数（计分项全拿到算通过）和得分${agentOnly ? "，只跑了 Agent" : ""}`}
                    />
                  );
                })}
                {item.status !== "completed" && (
                  <span className="ev-muted-note">
                    {runStatus(item.status).label}
                  </span>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
      {item.kind !== "special" && (
        <tr
          id={`history-metrics-${item.id}`}
          className="ev-history-metrics-row"
        >
          <td colSpan={10}>
            <div className="ev-history-metrics-panel">
              <div className="ev-history-metrics-heading">本条记录指标</div>
              <div className="ev-history-metrics-grid">
                {runModes(item).includes("agent") && (
                  <HistoryMetric
                    label="Agent 得分"
                    value={formatPoints(item.summary?.agent_score)}
                    hint={SCORE_RULE}
                  />
                )}
                {runModes(item).includes("fixed") &&
                  item.config.flow?.name === "full" && (
                    <HistoryMetric
                      label="固定流程得分"
                      value={formatPoints(item.summary?.score)}
                      hint={SCORE_RULE}
                    />
                  )}
                {runModes(item).includes("agent") && (
                  <HistoryMetric
                    label="Agent 资料命中率"
                    value={formatPercent(item.summary?.agent_recall)}
                    hint={
                      metricHint("agent_recall") ??
                      "Agent 找到资料，包含题目的计分项的比例"
                    }
                  />
                )}
                {runModes(item).includes("fixed") && (
                  <>
                    {/* 完整检索流程的新记录：最终交给模型的命中率（结果列显示的就是它）和误清空率。 */}
                    {item.config.flow?.name === "full" && (
                      <HistoryMetric
                        label="固定流程资料命中率"
                        value={formatPercent(item.summary?.recall_given)}
                        hint={sentence("recall_given")}
                      />
                    )}
                    {item.config.flow?.name === "full" && (
                      <HistoryMetric
                        label="误清空率"
                        value={formatPercent(item.summary?.wrong_clear_rate)}
                        hint={sentence("wrong_clear_rate")}
                      />
                    )}
                    <HistoryMetric
                      label="候选池 Recall"
                      value={formatPercent(item.summary?.recall_pool)}
                      hint={sentence("recall_pool")}
                    />
                    {/* 补齐召回、重排、阈值过滤三个阶段，避免只看首尾指标而定位不到重排损失。 */}
                    <HistoryMetric
                      label="重排 Recall"
                      value={formatPercent(item.summary?.recall_top)}
                      hint={sentence("recall_top")}
                    />
                    <HistoryMetric
                      label="最终 Recall"
                      value={formatPercent(item.summary?.recall_final)}
                      hint={sentence("recall_final")}
                    />
                    <HistoryMetric
                      label="候选池 MRR"
                      value={formatMetric("mrr_pool", item.summary?.mrr_pool)}
                      hint={sentence("mrr_pool")}
                    />
                    <HistoryMetric
                      label="误杀率"
                      value={formatPercent(item.summary?.false_reject_rate)}
                      hint={sentence("false_reject_rate")}
                    />
                    <HistoryMetric
                      label="漏放率"
                      value={formatPercent(item.summary?.false_accept_rate)}
                      hint={sentence("false_accept_rate")}
                    />
                  </>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
