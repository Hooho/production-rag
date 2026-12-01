import Table from "../../../../components/Table/Table";
import type { EvalParaphraseAnalysis } from "../../../../types/api/evalMetrics";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { formatPercent } from "../../utils/evalMetrics";
import { formatMetric } from "../../utils/evalMetrics";
import { metricLabel } from "../../utils/evalMetrics";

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
export function ParaphraseAnalysis({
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
