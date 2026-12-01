import type { CheckReport } from "../../../../types/api/graphChecks";
import { countApplied } from "../../utils/graphCheckOverview";
import type { Item } from "../GraphCheckItemCard/checkItemDisplay";

export function getCheckWriteChanges(
  report: CheckReport,
  items: Item[],
  accepted: Item[],
) {
  const decisions = report.decisions ?? {};
  // 上次写入的是哪几项（老记录没记 ids：当作写入的就是现在采纳的）。
  const writtenIds = new Set(
    report?.applied?.ids ??
      (report?.applied && countApplied(report.applied.items) > 0
        ? accepted.map((item) => item.id)
        : []),
  );
  const written = accepted.filter((item) => writtenIds.has(item.id));
  const added = accepted.filter((item) => !writtenIds.has(item.id));
  const dropped = items.filter(
    (item) =>
      writtenIds.has(item.id) && decisions[item.id]?.decision !== "accept",
  );
  const changeText =
    [
      added.length ? `新增 ${added.length}` : "",
      dropped.length ? `撤掉 ${dropped.length}` : "",
    ]
      .filter(Boolean)
      .join(" · ") || `${accepted.length} 项`;
  return { written, added, dropped, changeText };
}
