import type {
  DocumentGraphData,
  GraphView as GraphViewName,
} from "../../../../types/api/graphBrowse";

const VIEWS: [GraphViewName, string][] = [
  ["network", "图"],
  ["entities", "实体表"],
  ["relations", "关系表"],
  ["merges", "合并记录"],
];

export function DocumentGraphToolbar({
  view,
  stats,
  entityType,
  category,
  query,
  onViewChange,
  onEntityTypeChange,
  onCategoryChange,
  onQueryChange,
  onSearch,
}: {
  view: GraphViewName;
  stats: DocumentGraphData["stats"];
  entityType: string | null;
  category: string | null;
  query: string;
  onViewChange: (view: GraphViewName) => void;
  onEntityTypeChange: (type: string | null) => void;
  onCategoryChange: (category: string | null) => void;
  onQueryChange: (query: string) => void;
  onSearch: () => void;
}) {
  return (
    <div className="graph-filters">
      <div className="chunk-source-filter">
        {VIEWS.map(([value, label]) => (
          <button
            key={value}
            className={view === value ? "active" : ""}
            onClick={() => onViewChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {(view === "network" || view === "entities") && stats && (
        <select
          value={entityType ?? ""}
          onChange={(event) => onEntityTypeChange(event.target.value || null)}
        >
          <option value="">全部类型</option>
          {Object.keys(stats.type_counts).map((type) => (
            <option key={type} value={type}>
              {type}（{stats.type_counts[type]}）
            </option>
          ))}
        </select>
      )}
      {(view === "network" || view === "relations") && stats && (
        <select
          value={category ?? ""}
          onChange={(event) => onCategoryChange(event.target.value || null)}
        >
          <option value="">全部关系</option>
          {Object.keys(stats.category_counts).map((item) => (
            <option key={item} value={item}>
              {item}（{stats.category_counts[item]}）
            </option>
          ))}
        </select>
      )}
      {view !== "network" && (
        <input
          value={query}
          placeholder="搜索名字或描述"
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onSearch();
          }}
          onBlur={onSearch}
        />
      )}
    </div>
  );
}
