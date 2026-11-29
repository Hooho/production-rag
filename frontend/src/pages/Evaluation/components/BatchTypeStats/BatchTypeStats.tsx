import Table from "../../../../components/Table/Table";
import { Fragment, type ReactNode } from "react";
import type { EvalMaterial } from "../../../../types/api/evalRetrievalResults";
import { TypeTag } from "../TypeTag/TypeTag";
import { hueMap as typeHues } from "../../../../utils/hues";
import {
  batchColumnColor,
  type BatchColumn,
} from "../../utils/evaluationBatchColumns";
import { columnTypeStats } from "./columnTypeStats";
import { number, avg } from "../../utils/evaluationNumbers";

// 「按类型」表：和单次报告同样的两层表头，上层是列名，下层是得分、通过、证据命中率、纯检索命中率、交给模型的资料。
export function BatchTypeStats({
  columns,
  order,
}: {
  columns: BatchColumn[];
  order: string[];
}) {
  const columnColor = batchColumnColor(columns);
  const types: string[] = [];
  const byType = new Map<string, string[]>();
  for (const key of order) {
    const question = columns
      .map((column) => column.questions.get(key))
      .find(Boolean);
    const type = question?.type || "未分类";
    if (!byType.has(type)) {
      byType.set(type, []);
      types.push(type);
    }
    byType.get(type)!.push(key);
  }
  const hues = typeHues(types);
  const cell = (passed: number, count: number) => {
    const state =
      count > 0 && passed >= count ? "is-all" : passed === 0 ? "is-none" : "";
    return (
      <span className={`type-stat ${state}`}>
        {state === "is-all" && <b aria-label="全部通过">✓</b>}
        {passed} / {count}
      </span>
    );
  };
  const evidence = (hits: number, total: number) =>
    total ? (
      <span
        className={`type-stat ${hits >= total ? "is-all" : hits === 0 ? "is-none" : ""}`}
      >
        {Math.round((hits / total) * 100)}%
        <small>
          {hits} / {total}
        </small>
      </span>
    ) : (
      "—"
    );
  const score = (values: number[]) => {
    if (!values.length) return "—";
    const value = values.reduce((sum, item) => sum + item, 0) / values.length;
    return (
      <span
        className={`type-stat ${value >= 100 ? "is-all" : value <= 0 ? "is-none" : ""}`}
      >
        {Math.round(value * 10) / 10}
      </span>
    );
  };
  const material = (items: EvalMaterial[]) =>
    items.length ? (
      <span className="type-stat">
        {number(avg(items.map((item) => item.count)))} 段
        <small>
          约{" "}
          {Math.round(
            avg(items.map((item) => item.tokens)) ?? 0,
          ).toLocaleString()}{" "}
          token
        </small>
      </span>
    ) : (
      "—"
    );
  const row = (
    rowKey: string,
    label: ReactNode,
    keys: string[],
    isTotal = false,
  ) => (
    <tr key={rowKey} className={isTotal ? "is-total" : ""}>
      <td className="is-sticky-type">{label}</td>
      <td className="num is-sticky-count">{keys.length}</td>
      {columns.map((column) => {
        const stat = columnTypeStats(column, keys);
        const side = `${column.mode === "fixed" ? "is-fixed" : "is-agent"} ${columnColor(column)}`;
        return (
          <Fragment key={column.key}>
            <td className={`num ${side} is-col-start`}>{score(stat.scores)}</td>
            <td className={`num ${side}`}>{cell(stat.passed, stat.count)}</td>
            <td className={`num ${side}`}>{evidence(stat.hits, stat.total)}</td>
            <td className={`num ${side}`}>
              <div className="type-direct-stat">
                {evidence(stat.direct, stat.total)}
                <small>扩展命中 {stat.extension} 条证据</small>
              </div>
            </td>
            <td className={`num ${side}`}>{material(stat.materials)}</td>
          </Fragment>
        );
      })}
    </tr>
  );
  return (
    <Table
      containerProps={{
        className: "diag-table-wrap type-stats-wrap ag-batch-scroll",
      }}
      className="diag-table ev-table type-stats batch-config-colors"
    >
      <thead>
        <tr>
          <th rowSpan={2} className="is-sticky-type">
            类型
          </th>
          <th className="num is-sticky-count" rowSpan={2}>
            题数
          </th>
          {columns.map((column) => (
            <th
              key={column.key}
              colSpan={5}
              className={`${columnColor(column)} is-group is-col-start`}
            >
              {column.title}
            </th>
          ))}
        </tr>
        <tr>
          {columns.map((column) => {
            const side = `${column.mode === "fixed" ? "is-fixed" : "is-agent"} ${columnColor(column)}`;
            return (
              <Fragment key={column.key}>
                <th className={`num ${side} is-col-start`}>得分</th>
                <th className={`num ${side}`}>通过</th>
                <th className={`num ${side}`}>证据命中率</th>
                <th
                  className={`num ${side}`}
                  title="直接检索命中的证据数 / 全部证据数，不计扩展和读前后文"
                >
                  纯检索命中率
                </th>
                <th className={`num ${side}`}>交给模型的资料</th>
              </Fragment>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {types.map((type) =>
          row(type, <TypeTag type={type} hues={hues} />, byType.get(type)!),
        )}
        {types.length > 1 && row("合计", "合计", order, true)}
      </tbody>
    </Table>
  );
}
