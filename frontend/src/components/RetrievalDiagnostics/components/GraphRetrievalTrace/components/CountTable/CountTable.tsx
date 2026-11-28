import { useState, type ReactNode } from "react";
import Table from "../../../../../Table/Table";
import { PAGE_SIZE } from "../../constants";
import type { CountGroup } from "../../groupCounts";
import { TracePager } from "../TracePager/TracePager";

// 一步的数量表：每组一行，匹配多少、留下多少，第二个维度只给类型和数量（或个数），每行一个「详情」。
export function CountTable({
  first,
  groups,
  unit,
  distinctLabel,
  distinctUnit,
  renderDistinct,
  onDetail,
}: {
  first: string;
  groups: CountGroup[];
  unit: string;
  distinctLabel: string;
  // 给了单位就只显示有几种（例如「3 个」实体）；不给就列出每种各几条（例如「投资 5 · 创办 2」）。
  distinctUnit?: string;
  // 自定义第二个维度的显示（例如直接列出留下的实体名字）；给了就不用上面两种。
  renderDistinct?: (group: CountGroup) => ReactNode;
  onDetail: (key: string) => void;
}) {
  const [page, setPage] = useState(1);
  const current = Math.min(
    page,
    Math.max(1, Math.ceil(groups.length / PAGE_SIZE)),
  );
  return (
    <>
      <Table className="diag-table grt-table grt-count-table">
        <thead>
          <tr>
            <th>{first}</th>
            <th>匹配到</th>
            {distinctLabel !== "关系类型" && <th>留下</th>}
            <th>{distinctLabel}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {groups
            .slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
            .map((group) => (
              <tr key={group.key}>
                <td>{group.key}</td>
                <td className="num">
                  {group.total} {unit}
                </td>
                {distinctLabel !== "关系类型" && (
                  <td className="num">{group.kept}</td>
                )}
                <td>
                  {group.distinct.size === 0
                    ? "—"
                    : renderDistinct
                      ? renderDistinct(group)
                      : distinctUnit
                        ? `${group.distinct.size} ${distinctUnit}`
                        : [...group.distinct.entries()]
                            .sort((a, b) => b[1] - a[1])
                            .map(([name, count]) => `${name} ${count}`)
                            .join(" · ")}
                </td>
                <td className="grt-count-action">
                  <button
                    type="button"
                    className="link-button button-sm"
                    onClick={() => onDetail(group.key)}
                  >
                    详情
                  </button>
                </td>
              </tr>
            ))}
        </tbody>
      </Table>
      {groups.length > PAGE_SIZE && (
        <TracePager page={current} total={groups.length} onPage={setPage} />
      )}
    </>
  );
}
