import { filterRelatedEntities } from "../../../../utils/graphEntitySearch";
import { type CSSProperties } from "react";
import { labelHue } from "../../../../utils/hues";
import {
  type GraphEntityDetail,
  type GraphRelationRow,
  type GraphEdge,
} from "../../../../dao/graphBrowse";
import { GraphRelationItem } from "../GraphRelationItem/GraphRelationItem";

export function GraphEntityRelations({
  detail,
  entityId,
  documentId,
  visibleEdges,
  scope,
  setScope,
  onScopeChange,
  category,
  setCategory,
  onHighlightCategory,
  onEntityQueryChange,
  draftQuery,
  nameQuery,
  setDraftQuery,
  setLocalQuery,
  searchId,
  onShowMatches,
  matchingLimitReached,
  highlightedRelationId,
  onHighlightRelation,
  onOpenChunk,
}: {
  detail: GraphEntityDetail;
  entityId: string;
  documentId: string | null | undefined;
  visibleEdges: GraphEdge[] | undefined;
  scope: "visible" | "all";
  setScope: (scope: "visible" | "all") => void;
  onScopeChange: ((scope: "visible" | "all") => void) | undefined;
  category: string | null;
  setCategory: (category: string | null) => void;
  onHighlightCategory: ((category: string | null) => void) | undefined;
  onEntityQueryChange: ((query: string) => void) | undefined;
  draftQuery: string;
  nameQuery: string;
  setDraftQuery: (query: string) => void;
  setLocalQuery: (query: string) => void;
  searchId: string;
  onShowMatches: ((query: string, category: string | null) => void) | undefined;
  matchingLimitReached: boolean;
  highlightedRelationId: string | undefined;
  onHighlightRelation: ((row: GraphRelationRow) => void) | undefined;
  onOpenChunk:
    | ((chunkId: string, position: number, documentId: string) => void)
    | undefined;
}) {
  const visibleKeys = new Set(
    visibleEdges?.flatMap((edge) =>
      edge.categories.map((name) => `${edge.source}>${edge.target}|${name}`),
    ),
  );
  const isVisible = (row: GraphRelationRow) =>
    visibleKeys.has(`${row.source_id}>${row.target_id}|${row.category}`);
  const visibleRelations = detail.relations.filter(isVisible);
  const scopedRelations =
    visibleEdges !== undefined && scope === "visible"
      ? visibleRelations
      : detail.relations;
  const categoryCounts = new Map<string, number>();
  for (const row of scopedRelations) {
    categoryCounts.set(
      row.category,
      (categoryCounts.get(row.category) ?? 0) + 1,
    );
  }
  const categoryRelations =
    category === null
      ? scopedRelations
      : scopedRelations.filter((row) => row.category === category);
  const relations = filterRelatedEntities(
    categoryRelations,
    entityId,
    nameQuery,
  );
  const matchingEntities = new Set(
    relations.map((row) =>
      row.source_id === entityId ? row.target_id : row.source_id,
    ),
  );
  const hiddenMatches = new Set(
    relations
      .filter((row) => !isVisible(row))
      .map((row) =>
        row.source_id === entityId ? row.target_id : row.source_id,
      ),
  );

  return (
    <section className="graph-entity-relations" aria-label="实体关系">
      <div className="graph-relations-header">
        <h4>
          关系（{relations.length} / {detail.relations.length}）
        </h4>
        {visibleEdges !== undefined && (
          <div
            className="graph-relation-scope"
            role="group"
            aria-label="关系显示范围"
          >
            <button
              type="button"
              aria-pressed={scope === "visible"}
              onClick={() => {
                setScope("visible");
                onScopeChange?.("visible");
                setCategory(null);
                onHighlightCategory?.(null);
              }}
            >
              图中关系 {visibleRelations.length}
            </button>
            <button
              type="button"
              aria-pressed={scope === "all"}
              onClick={() => {
                setScope("all");
                onScopeChange?.("all");
                setCategory(null);
                onHighlightCategory?.(null);
              }}
            >
              全部关系 {detail.relations.length}
            </button>
          </div>
        )}
        <div
          className="graph-relation-categories"
          role="group"
          aria-label="筛选关系分类"
        >
          <button
            type="button"
            aria-pressed={category === null}
            onClick={() => {
              setCategory(null);
              onHighlightCategory?.(null);
            }}
          >
            全部 {scopedRelations.length}
          </button>
          {[...categoryCounts].map(([name, count]) => (
            <button
              type="button"
              key={name}
              className="tag is-hue"
              style={{ "--tag-h": labelHue(name) } as CSSProperties}
              aria-pressed={category === name}
              onClick={() => {
                setCategory(name);
                onHighlightCategory?.(name);
              }}
            >
              {name} {count}
            </button>
          ))}
        </div>
        <form
          className="graph-entity-search"
          onSubmit={(event) => {
            event.preventDefault();
            const query = draftQuery.trim();
            setLocalQuery(query);
            onEntityQueryChange?.(query);
          }}
        >
          <label htmlFor={searchId}>在当前关系中查找实体</label>
          <div className="graph-entity-search-row">
            <input
              id={searchId}
              type="search"
              value={draftQuery}
              placeholder="输入实体名称，例如腾讯"
              onChange={(event) => setDraftQuery(event.target.value)}
            />
            <button type="submit" className="secondary-button">
              搜索
            </button>
            {(draftQuery || nameQuery) && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setDraftQuery("");
                  setLocalQuery("");
                  onEntityQueryChange?.("");
                }}
              >
                清空
              </button>
            )}
          </div>
          {nameQuery.trim() && (
            <small role="status">
              匹配 {matchingEntities.size} 个实体、{relations.length} 条关系
            </small>
          )}
          {nameQuery.trim() &&
            scope === "all" &&
            hiddenMatches.size > 0 &&
            onShowMatches && (
              <button
                type="button"
                className="secondary-button"
                disabled={matchingLimitReached}
                title="遵循顶部类型筛选，图中最多显示300个实体"
                onClick={() => onShowMatches(nameQuery.trim(), category)}
              >
                {matchingLimitReached
                  ? "已达300个实体上限，请先收起部分展开"
                  : "显示匹配实体"}
                （{hiddenMatches.size} 个未显示）
              </button>
            )}
        </form>
      </div>
      <ul>
        {relations.map((row, index) => (
          <GraphRelationItem
            key={row.id}
            row={row}
            number={index + 1}
            entityId={detail.entity.id}
            onOpenChunk={onOpenChunk}
            showDocument={!documentId}
            highlighted={highlightedRelationId === row.id && isVisible(row)}
            onHighlight={
              isVisible(row) && onHighlightRelation
                ? () => onHighlightRelation(row)
                : undefined
            }
          />
        ))}
      </ul>
      {relations.length === 0 && (
        <p className="graph-note">
          {nameQuery.trim()
            ? "当前范围没有名称匹配的实体，可清空查找或切换到全部关系。"
            : "当前范围没有关系，可切换显示范围或展开邻居。"}
        </p>
      )}
    </section>
  );
}
