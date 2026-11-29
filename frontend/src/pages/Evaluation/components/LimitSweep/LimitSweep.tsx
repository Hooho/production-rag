import styles from "./LimitSweep.module.css";
import Table from "../../../../components/Table/Table";
import type { EvalLimitPoint } from "../../../../types/api/evalMetrics";
import { formatPercent } from "../../utils/evalMetrics";

// 「交给模型的段数」扫描：在当前阈值下，段数取不同值时计分项召回和平均实际交给模型几段。
// 召回在某个段数之后不再上升，说明再多给也找不到更多计分项，只会让输入更长。
export function LimitSweep({
  points,
  current,
}: {
  points: EvalLimitPoint[];
  current: number | null;
}) {
  if (points.length === 0) return null;
  const top = Math.max(...points.map((point) => point.recall_final ?? 0));
  const enough = points.find((point) => (point.recall_final ?? 0) >= top);
  return (
    <div className={styles["ev-limit-sweep"]}>
      <div className={styles["ev-section-title"]}>
        交给模型的段数<small>在当前阈值下离线重算，不需要重新检索</small>
      </div>
      <p className={styles["ev-muted-note"]}>
        {enough && (
          <>
            段数达到 <strong>{enough.return_limit}</strong> 时召回已到最高{" "}
            {formatPercent(top)}，再多只会让输入更长。
          </>
        )}
        现在是 {current ?? "—"} 段。
      </p>
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table"
      >
        <thead>
          <tr>
            <th className="num">段数</th>
            <th className="num">计分项召回</th>
            <th className="num">计分项全部命中</th>
            <th className="num">多计分项题召回</th>
            <th className="num">平均实际交给模型</th>
            <th className="num">被段数截断的题</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr
              key={point.return_limit}
              className={point.return_limit === current ? "is-current" : ""}
            >
              <td className="num">{point.return_limit}</td>
              <td className="num">{formatPercent(point.recall_final)}</td>
              <td className="num">
                {point.complete} / {point.answerable}
              </td>
              <td className="num">
                {point.multi_evidence
                  ? `${formatPercent(point.multi_evidence_recall)}（${point.multi_evidence} 题）`
                  : "—"}
              </td>
              <td className="num">
                {point.avg_returned?.toFixed(2) ?? "—"} 段
              </td>
              <td className="num">
                {point.capped} / {point.total}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
