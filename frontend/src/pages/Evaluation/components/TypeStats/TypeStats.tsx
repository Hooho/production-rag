import Table from "../../../../components/Table/Table";
import { TypeStatsRow } from "./components/TypeStatsRow/TypeStatsRow";
import { summarizeTypeStats, type TypeStat } from "./summarizeTypeStats";

// 按类型统计：每类题的通过数（证据全拿到算通过），以及证据命中条数（命中的证据 / 全部证据）。
// 只看通过数会掩盖差别：汇总题拿到 6/7 和 1/7 都算没通过。两种模式一起跑时固定流程、Agent 各两列；最后一行是合计。
export function TypeStats({
  stats,
  hues,
  both,
}: {
  stats: TypeStat[];
  hues: Map<string, number>;
  both: boolean;
}) {
  const total = summarizeTypeStats(stats);
  const hasScore = stats.some(
    (row) => row.fixed_score !== undefined || row.agent_score !== undefined,
  );
  const hasMaterial = stats.some(
    (row) =>
      row.fixed_material_tokens !== undefined ||
      row.agent_material_tokens !== undefined,
  );
  const hasEvidence = stats.some((row) => row.evidence_total);
  const hasDirect = stats.some(
    (row) => row.fixed_direct !== undefined || row.agent_direct !== undefined,
  );
  const rowOptions = {
    hues,
    both,
    hasScore,
    hasEvidence,
    hasDirect,
    hasMaterial,
  };
  return (
    <Table
      containerProps={{ className: "diag-table-wrap type-stats-wrap" }}
      className="diag-table ev-table type-stats"
    >
      {/* 两种模式一起跑时表头分两行：上面一行写模式，下面是各自的得分、通过、证据命中率；两边用不同底色区分。 */}
      <thead>
        {both ? (
          <>
            <tr>
              <th rowSpan={2}>类型</th>
              <th className="num" rowSpan={2}>
                题数
              </th>
              <th
                className="is-fixed is-group"
                colSpan={
                  1 +
                  (hasScore ? 1 : 0) +
                  (hasEvidence ? 1 : 0) +
                  (hasDirect ? 1 : 0) +
                  (hasMaterial ? 1 : 0)
                }
              >
                固定流程
              </th>
              <th
                className="is-agent is-group"
                colSpan={
                  1 +
                  (hasScore ? 1 : 0) +
                  (hasEvidence ? 1 : 0) +
                  (hasDirect ? 1 : 0) +
                  (hasMaterial ? 1 : 0)
                }
              >
                Agent
              </th>
            </tr>
            <tr>
              {hasScore && <th className="num is-fixed">得分</th>}
              <th className="num is-fixed">通过</th>
              {hasEvidence && <th className="num is-fixed">证据命中率</th>}
              {hasDirect && (
                <th
                  className="num is-fixed"
                  title="直接检索命中的证据数 / 全部证据数，不计扩展和读前后文"
                >
                  纯检索命中率
                </th>
              )}
              {hasMaterial && <th className="num is-fixed">交给模型的资料</th>}
              {hasScore && <th className="num is-agent">得分</th>}
              <th className="num is-agent">通过</th>
              {hasEvidence && <th className="num is-agent">证据命中率</th>}
              {hasDirect && (
                <th
                  className="num is-agent"
                  title="直接检索命中的证据数 / 全部证据数，不计扩展和读前后文"
                >
                  纯检索命中率
                </th>
              )}
              {hasMaterial && <th className="num is-agent">交给模型的资料</th>}
            </tr>
          </>
        ) : (
          <tr>
            <th>类型</th>
            <th className="num">题数</th>
            {hasScore && <th className="num">得分</th>}
            <th className="num">通过</th>
            {hasEvidence && <th className="num">证据命中率</th>}
            {hasDirect && <th className="num">纯检索命中率</th>}
          </tr>
        )}
      </thead>
      <tbody>
        {stats.map((item) => (
          <TypeStatsRow key={item.type} item={item} {...rowOptions} />
        ))}
        {stats.length > 1 && (
          <TypeStatsRow item={total} isTotal {...rowOptions} />
        )}
      </tbody>
    </Table>
  );
}
