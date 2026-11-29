import Table from "../../../../components/Table/Table";
import { Fragment, useState } from "react";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { formatMetric } from "../../utils/evalMetrics";
import { metricLabel } from "../../utils/evalMetrics";
import { METRIC_HINTS } from "../../utils/evalMetrics";
import { ParaphraseAnalysis } from "../ParaphraseAnalysis/ParaphraseAnalysis";

export function TypeTable({ run }: { run: EvalRun }) {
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
