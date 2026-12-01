import Table from "../../../../components/Table/Table";
import type { EvalRun } from "../../../../types/api/evalRuns";
import type { EvalSweepPoint } from "../../../../types/api/evalMetrics";
import { LimitSweep } from "../LimitSweep/LimitSweep";
import { SweepChart } from "../SweepChart/SweepChart";
import { formatPercent } from "../../utils/evalMetrics";

// 阈值扫描：同一批重排概率在不同阈值下的误杀率、漏放率和过滤后召回率。
export function SweepPanel({ run }: { run: EvalRun }) {
  const sweep = run.sweep ?? [];
  if (sweep.length === 0)
    return (
      <div className="ev-empty">
        <h3>这次评测没有阈值扫描</h3>
        <p>这次没启用重排，没有分数可扫。</p>
      </div>
    );
  const current = run.config.min_score ?? null;
  let best: EvalSweepPoint | null = null;
  for (const point of sweep) {
    const cost =
      (point.false_reject_rate ?? 0) + (point.false_accept_rate ?? 0);
    if (
      !best ||
      cost < (best.false_reject_rate ?? 0) + (best.false_accept_rate ?? 0)
    )
      best = point;
  }
  return (
    <div>
      <p className="ev-muted-note">
        阈值越高，漏放越少、误杀越多。
        {best && (
          <>
            {" "}
            两者之和最小在 <strong>
              {best.threshold.toFixed(2)}
            </strong>（误杀 {formatPercent(best.false_reject_rate)}，漏放{" "}
            {formatPercent(best.false_accept_rate)}），改之前先用留出集验证。
          </>
        )}
      </p>
      <SweepChart sweep={sweep} current={current} />
      <details className="ev-table-view">
        <summary>表格视图</summary>
        <Table
          containerProps={{ className: "diag-table-wrap" }}
          className="diag-table ev-table"
        >
          <thead>
            <tr>
              <th className="num">阈值</th>
              <th className="num">误杀率</th>
              <th className="num">漏放率</th>
              <th className="num">过滤后 Recall</th>
            </tr>
          </thead>
          <tbody>
            {sweep.map((point) => (
              <tr
                key={point.threshold}
                className={
                  current !== null && Math.abs(point.threshold - current) < 1e-6
                    ? "is-current"
                    : ""
                }
              >
                <td className="num">{point.threshold.toFixed(2)}</td>
                <td className="num">
                  {formatPercent(point.false_reject_rate)}
                </td>
                <td className="num">
                  {formatPercent(point.false_accept_rate)}
                </td>
                <td className="num">{formatPercent(point.recall_final)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </details>
      <LimitSweep
        points={run.limit_sweep ?? []}
        current={run.config.return_limit ?? null}
      />
    </div>
  );
}
