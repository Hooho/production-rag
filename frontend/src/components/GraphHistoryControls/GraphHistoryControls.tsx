import type { useGraphHistory } from "../../hooks/useGraphHistory";
import type { GraphHistoryEntry } from "../../types/graphHistory";

export function GraphHistoryControls({
  history,
  name,
}: {
  history: ReturnType<typeof useGraphHistory>;
  name: (id: string) => string;
}) {
  function label(entry: GraphHistoryEntry) {
    const value = entry.selection;
    if (value.edge)
      return `${name(value.edge.source)} → ${name(value.edge.target)} · ${value.edge.categories.join("、")}`;
    if (value.relation)
      return `${value.relation.source_entity} → ${value.relation.target_entity} · ${value.relation.category}`;
    if (!value.selected) return "图谱概览";
    const category =
      value.category?.entityId === value.selected
        ? value.category.category
        : null;
    return `${name(value.selected)} · ${category ?? "全部关系"}`;
  }
  return (
    <nav className="graph-history-controls" aria-label="图谱浏览历史">
      <button
        type="button"
        className="secondary-button"
        disabled={!history.back}
        onClick={() => history.go(-1)}
        title={
          history.back ? `后退到：${label(history.back)}` : "没有更早的浏览记录"
        }
      >
        {history.back ? `← 后退到：${label(history.back)}` : "← 后退"}
      </button>
    </nav>
  );
}
