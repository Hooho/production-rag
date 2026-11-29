import Table from "../../../../components/Table/Table";
import type { EvalRun } from "../../../../types/api/evalRuns";
import type { EvalSummary } from "../../../../types/api/evalMetrics";
import { formatPoints } from "../../utils/score";
import { percent, number } from "../../utils/evaluationNumbers";
import { ModeCards } from "../ModeCards/ModeCards";
import { CompareLine } from "../CompareLine/CompareLine";
import { AgentQuestionList } from "../AgentQuestionList/AgentQuestionList";

// 「对比」页签（固定流程和 Agent 一起跑时默认打开）：两边的核心指标左右并排，下面是逐题对比，点开看两边的检索日志。
export function ComparePanel({ run }: { run: EvalRun }) {
  const summary: EvalSummary = run.summary ?? {};
  return (
    <div className="ev-overview ag-eval">
      <p className="ev-muted-note">
        {summary.answerable_count ?? 0} 道能回答 ·{" "}
        {summary.unanswerable_count ?? 0}{" "}
        道无法回答，比的是最后交给模型的资料里有没有计分项。
      </p>
      <ModeCards
        questions={run.questions ?? []}
        config={run.config}
        params={run.params}
        hasFixed
        hasAgent
      />
      {run.comparison && <CompareLine counts={run.comparison} />}
      <div className="ev-section-title">
        按题目类型<small>得分和资料命中率</small>
      </div>
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table"
      >
        <thead>
          <tr>
            <th>题型</th>
            <th className="num">题数</th>
            <th className="num">固定流程得分</th>
            <th className="num">Agent 得分</th>
            <th className="num">固定流程命中率</th>
            <th className="num">Agent 命中率</th>
            <th className="num">固定流程资料</th>
            <th className="num">Agent 资料</th>
            <th className="num">Agent 平均检索次数</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(run.by_type ?? {}).map(([type, row]) => (
            <tr key={type}>
              <td>{type}</td>
              <td className="num">{row.count ?? row.agent_count ?? "—"}</td>
              <td className="num">{formatPoints(row.score)}</td>
              <td className="num">{formatPoints(row.agent_score)}</td>
              <td className="num">
                {percent(row.recall_given ?? row.recall_final)}
              </td>
              <td className="num">{percent(row.agent_recall)}</td>
              <td className="num">
                {row.material_avg_count === undefined ||
                row.material_avg_count === null
                  ? "—"
                  : `${number(row.material_avg_count)} 段 · 约 ${Math.round(row.material_avg_tokens ?? 0).toLocaleString()} token`}
              </td>
              <td className="num">
                {row.agent_material_avg_count === undefined ||
                row.agent_material_avg_count === null
                  ? "—"
                  : `${number(row.agent_material_avg_count)} 段 · 约 ${Math.round(row.agent_material_avg_tokens ?? 0).toLocaleString()} token`}
              </td>
              <td className="num">{number(row.agent_avg_searches)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="ev-section-title">
        逐题<small>点开看两边的检索日志</small>
      </div>
      <AgentQuestionList run={run} hasFixed />
    </div>
  );
}
