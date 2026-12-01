import type { GraphHopInfo } from "../../types/graphHops";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { getGraphEntity } from "../../dao/graphBrowse";
import type {
  GraphEntityDetail,
  GraphRelationRow,
  GraphEdge,
} from "../../types/api/graphBrowse";
import { Tag } from "../Tag/Tag";
import { typeColor } from "../GraphView/GraphView";
import { GraphEntityRelations } from "./components/GraphEntityRelations/GraphEntityRelations";

// 实体详情：标准名、类型；由哪些名字合并而来（各自出自第几片、用什么方法合并）；出现在哪些文档；全部关系和出处。
// documentId 给了只看这份文档里的，不给看全局（管理员）。
// embedded = true 时放进弹窗里用：关掉的按钮由弹窗自己带，面板不再自己收边距。
// summaryOnly = true 时只说实体本身：不列关系，也不列每个名字出自第几片。
export function GraphEntityPanel({
  hopInfo,
  entityId,
  documentId,
  version,
  onClose,
  onOpenChunk,
  onFocus,
  onOpenDocument,
  visibleEdges,
  highlightedRelationId,
  onHighlightRelation,
  onHighlightCategory,
  selectedCategory,
  selectedScope,
  onScopeChange,
  entityQuery,
  onEntityQueryChange,
  onShowMatches,
  matchingLimitReached = false,
  embedded = false,
  summaryOnly = false,
}: {
  hopInfo?: GraphHopInfo | null;
  onOpenDocument?: (documentId: string) => void;
  entityId: string;
  documentId?: string | null;
  // 文档页签正在查看的图谱版本（不传就是生效版本）。
  version?: string | null;
  onClose: () => void;
  onOpenChunk?: (chunkId: string, position: number, documentId: string) => void;
  onFocus?: (entityId: string) => void;
  visibleEdges?: GraphEdge[];
  highlightedRelationId?: string;
  onHighlightRelation?: (row: GraphRelationRow) => void;
  onHighlightCategory?: (category: string | null) => void;
  selectedCategory?: string | null;
  selectedScope?: "visible" | "all";
  onScopeChange?: (scope: "visible" | "all") => void;
  entityQuery?: string;
  onEntityQueryChange?: (query: string) => void;
  onShowMatches?: (query: string, category: string | null) => void;
  matchingLimitReached?: boolean;
  embedded?: boolean;
  summaryOnly?: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState<GraphEntityDetail | null>(null);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<"visible" | "all">("visible");
  const [category, setCategory] = useState<string | null>(null);
  const [localQuery, setLocalQuery] = useState("");
  const nameQuery = entityQuery ?? localQuery;
  const [draftQuery, setDraftQuery] = useState(entityQuery ?? "");
  const searchId = useId();
  useEffect(() => {
    setDraftQuery(entityQuery ?? "");
  }, [entityQuery, entityId]);
  useEffect(() => {
    setCategory(selectedCategory ?? null);
  }, [selectedCategory]);
  useEffect(() => {
    setScope(selectedScope ?? "visible");
  }, [selectedScope]);
  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setLocalQuery("");
    setError("");
    setCategory(selectedCategory ?? null);
    setScope(selectedScope ?? "visible");
    getGraphEntity(entityId, documentId, version)
      .then((value) => !cancelled && setDetail(value))
      .catch((reason: Error) => !cancelled && setError(reason.message));
    return () => {
      cancelled = true;
    };
  }, [entityId, documentId, version]);
  useLayoutEffect(() => {
    const element = header.current;
    const container = panel.current;
    if (!detail || !element || !container) return;
    const measure = () =>
      container.style.setProperty(
        "--entity-header-height",
        `${element.getBoundingClientRect().height}px`,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      container.style.removeProperty("--entity-header-height");
    };
  }, [detail]);
  if (error)
    return (
      <aside className="graph-side">
        <p className="field-error">{error}</p>
      </aside>
    );
  if (!detail)
    return (
      <aside className="graph-side">
        <p className="graph-note">正在读取实体详情…</p>
      </aside>
    );
  const color = typeColor(detail.entity.type);
  return (
    <aside ref={panel} className="graph-side graph-entity-panel">
      <div ref={header} className="graph-entity-header">
        <div className="graph-side-heading">
          <h3>
            {detail.entity.name}{" "}
            <span
              className="tag is-sm"
              style={{
                background: color.fill,
                color: color.text,
                borderColor: color.stroke,
              }}
            >
              {detail.entity.type}
            </span>
          </h3>
          {!embedded && (
            <button type="button" className="link-button" onClick={onClose}>
              关闭
            </button>
          )}
        </div>
        {hopInfo && (
          <p className="graph-note">
            距起点「{hopInfo.rootName}」：
            {hopInfo.distances.has(entityId)
              ? `${hopInfo.distances.get(entityId)}跳`
              : "未连通"}
          </p>
        )}
        {detail.entity.description && (
          <p className="graph-note">{detail.entity.description}</p>
        )}
        {onFocus && (
          <button
            type="button"
            className="link-button"
            onClick={() => onFocus(detail.entity.id)}
          >
            在图里展开关系（每次最多 15 个邻居）
          </button>
        )}
      </div>
      <h4>由这些名字合并而来（{detail.names.length}）</h4>
      <ul>
        {detail.names.map((item, index) => (
          <li key={`${item.name}-${item.method}`}>
            <span className="graph-item-number">{index + 1}.</span>{" "}
            <strong>{item.name}</strong>{" "}
            <Tag size="sm" plain hue>
              {item.method_label}
            </Tag>
            <small>
              出现 {item.count} 次
              {summaryOnly
                ? ""
                : `：${item.positions.slice(0, 8).map((position, index) => (
                    <button
                      key={`${item.chunk_ids[index]}-${index}`}
                      type="button"
                      className="link-button"
                      disabled={!onOpenChunk || !documentId}
                      onClick={() =>
                        documentId &&
                        onOpenChunk?.(
                          item.chunk_ids[index],
                          position,
                          documentId,
                        )
                      }
                    >
                      第 {position + 1} 片
                    </button>
                  ))}
                  {item.positions.length > 8 ? " …" : ""}`}
            </small>
            {item.descriptions.length > 0 && (
              <small>{item.descriptions.join("；")}</small>
            )}
          </li>
        ))}
      </ul>
      {!documentId && (
        <>
          <h4>出现在 {detail.documents.length} 份文档</h4>
          <ul>
            {detail.documents.map((item) => (
              <li key={item.document_id}>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => onOpenDocument?.(item.document_id)}
                >
                  {item.title ?? item.document_id}
                </button>
                <small>
                  名字出现 {item.mention_count} 次 · 关系 {item.relation_count}{" "}
                  条
                </small>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* 只要实体本身时不列关系：检索诊断里看关系有专门的表，这里再列一遍是重复。 */}
      {!summaryOnly && (
        <GraphEntityRelations
          detail={detail}
          entityId={entityId}
          documentId={documentId}
          visibleEdges={visibleEdges}
          scope={scope}
          setScope={setScope}
          onScopeChange={onScopeChange}
          category={category}
          setCategory={setCategory}
          onHighlightCategory={onHighlightCategory}
          onEntityQueryChange={onEntityQueryChange}
          draftQuery={draftQuery}
          nameQuery={nameQuery}
          setDraftQuery={setDraftQuery}
          setLocalQuery={setLocalQuery}
          searchId={searchId}
          onShowMatches={onShowMatches}
          matchingLimitReached={matchingLimitReached}
          highlightedRelationId={highlightedRelationId}
          onHighlightRelation={onHighlightRelation}
          onOpenChunk={onOpenChunk}
        />
      )}
    </aside>
  );
}
