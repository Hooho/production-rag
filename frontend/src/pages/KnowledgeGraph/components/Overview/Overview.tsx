import { graphHops } from "../../../../utils/graphHops";
import { GraphHistoryControls } from "../../../../components/GraphHistoryControls/GraphHistoryControls";
import { useGraphHistory } from "../../../../hooks/useGraphHistory";
import { DocumentChunkDialog } from "../../../../components/DocumentChunkDialog/DocumentChunkDialog";
import type { ChunkTarget } from "../../../../types/documentChunk";
import { GraphRelationPanel } from "../../../../components/GraphRelationPanel/GraphRelationPanel";
import type {
  GraphEdge,
  GraphRelationRow,
} from "../../../../types/api/graphBrowse";
import { useEffect, useRef, useState } from "react";
import { getGraphOverview } from "../../../../dao/graphBrowse";
import type { GraphOverview } from "../../../../types/api/graphBrowse";
import { GraphEntityPanel } from "../../../../components/GraphEntityPanel/GraphEntityPanel";
import { GraphWorkspace } from "../../../../components/GraphWorkspace/GraphWorkspace";
import { GraphExplorerControls } from "../../../../components/GraphExplorerControls/GraphExplorerControls";
import { useGraphExplorer } from "../../../../hooks/useGraphExplorer";
import { GraphView } from "../../../../components/GraphView/GraphView";

export function Overview({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [chunkTarget, setChunkTarget] = useState<ChunkTarget | null>(null);
  const openChunk = (chunkId: string, position: number, documentId: string) =>
    setChunkTarget({ chunkId, position, documentId });
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [entityType, setEntityType] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [highlightedCategory, setHighlightedCategory] = useState<{
    entityId: string;
    category: string | null;
  } | null>(null);
  const explorer = useGraphExplorer(highlightedCategory);
  const { search, focus, limit, center } = explorer;
  const [hopRoot, setHopRoot] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [highlightedRelation, setHighlightedRelation] =
    useState<GraphRelationRow | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);
  const knownNames = useRef(new Map<string, string>());
  const [relationScope, setRelationScope] = useState<"visible" | "all">(
    "visible",
  );
  const history = useGraphHistory(
    JSON.stringify([documentId, entityType, category]),
    {
      selected,
      category: highlightedCategory,
      relation: highlightedRelation,
      edge: selectedEdge,
      scope: relationScope,
    },
    explorer.snapshot,
    (entry, exploration) => {
      setSelected(entry.selected);
      setHighlightedCategory(entry.category);
      setHighlightedRelation(entry.relation);
      setSelectedEdge(entry.edge);
      setRelationScope(entry.scope);
      explorer.restore(exploration);
    },
  );
  const [data, setData] = useState<GraphOverview | null>(null);
  const hopInfo = graphHops(data?.network, hopRoot);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    getGraphOverview({
      document_id: documentId,
      type: entityType,
      category,
      q: search,
      focus,
      center,
      limit,
    })
      .then((value) => {
        if (!cancelled) {
          setData(value);
          setError("");
        }
      })
      .catch((reason: Error) => !cancelled && setError(reason.message));
    return () => {
      cancelled = true;
    };
  }, [documentId, entityType, category, search, focus, center, limit]);
  for (const node of data?.network?.nodes ?? [])
    knownNames.current.set(node.id, node.name);
  if (error) return <div className="document-panel-empty">{error}</div>;
  if (!data) return <div className="document-panel-empty">正在读取图谱…</div>;
  if (data.documents.length === 0)
    return (
      <div className="document-panel-empty">
        还没有文档建过图。可以在「建图任务」里选文档建图，或者在文档详情的「实体关系」页签里建图。
      </div>
    );
  return (
    <div className="graph-panel">
      <GraphWorkspace>
        <div className="graph-filters">
          <select
            value={documentId ?? ""}
            onChange={(event) => {
              setDocumentId(event.target.value || null);
              explorer.reset();
              setSelected(null);
              setSelectedEdge(null);
            }}
          >
            <option value="">全部 {data.documents.length} 份文档</option>
            {data.documents.map((item) => (
              <option key={item.document_id} value={item.document_id}>
                {item.title}
              </option>
            ))}
          </select>
          <select
            value={entityType ?? ""}
            onChange={(event) => setEntityType(event.target.value || null)}
          >
            <option value="">全部类型</option>
            {Object.entries(data.type_counts).map(([type, count]) => (
              <option key={type} value={type}>
                {type}（{count}）
              </option>
            ))}
          </select>
          <select
            value={category ?? ""}
            onChange={(event) => setCategory(event.target.value || null)}
          >
            <option value="">全部关系</option>
            {Object.entries(data.category_counts).map(([item, count]) => (
              <option key={item} value={item}>
                {item}（{count}）
              </option>
            ))}
          </select>
        </div>
        <GraphExplorerControls
          hopInfo={hopInfo}
          onSetRoot={setHopRoot}
          explorer={explorer}
          network={data.network}
          matches={data.matches}
          selected={selected}
          onClearSelection={() => {
            setSelected(null);
            setSelectedEdge(null);
          }}
        />
        <div
          className={`graph-workspace-body${selected || selectedEdge ? " graph-body" : ""}`}
        >
          <div>
            <GraphView
              hopInfo={hopInfo}
              navigation={
                <GraphHistoryControls
                  history={history}
                  name={(id) => knownNames.current.get(id) ?? "实体"}
                />
              }
              canvasRestore={history.canvasRestore}
              onCanvasChange={history.saveCanvas}
              entityQuery={
                explorer.entitySearch?.entityId === selected
                  ? explorer.entitySearch.query
                  : ""
              }
              nodes={data.network.nodes}
              edges={data.network.edges}
              selected={selected}
              selectedEdge={selectedEdge?.id}
              highlightedCategory={
                highlightedCategory?.entityId === selected
                  ? highlightedCategory.category
                  : null
              }
              highlightedEdgeCategory={highlightedRelation?.category}
              highlightedEdge={
                highlightedRelation &&
                (highlightedRelation.source_id === selected ||
                  highlightedRelation.target_id === selected)
                  ? `${highlightedRelation.source_id}>${highlightedRelation.target_id}|${highlightedRelation.category}`
                  : undefined
              }
              onSelect={(id) => {
                setSelected(id);
                setHighlightedCategory(null);
                setHighlightedRelation(null);
                setSelectedEdge(null);
              }}
              onSelectEdge={(edge) => {
                setSelectedEdge(edge);
                setSelected(null);
              }}
              onExpand={explorer.expand}
            />
            <p className="graph-note">
              显示 {data.network.nodes.length} / {data.network.total_entities}{" "}
              个实体、{data.network.edges.length} 条边（
              {data.network.total_relations} 条关系）。
            </p>
          </div>
          {chunkTarget && (
            <DocumentChunkDialog
              target={chunkTarget}
              onClose={() => setChunkTarget(null)}
            />
          )}
          {selectedEdge && (
            <GraphRelationPanel
              edge={selectedEdge}
              documentId={documentId}
              category={selectedEdge.categories[0]}
              onClose={() => setSelectedEdge(null)}
              onOpenChunk={openChunk}
            />
          )}
          {selected && (
            <GraphEntityPanel
              entityId={selected}
              hopInfo={hopInfo}
              entityQuery={
                explorer.entitySearch?.entityId === selected
                  ? explorer.entitySearch.query
                  : ""
              }
              onEntityQueryChange={(query) => {
                explorer.setEntitySearch({ entityId: selected, query });
                setHighlightedRelation(null);
              }}
              onShowMatches={(query, category) =>
                explorer.showMatches(selected, query, category)
              }
              matchingLimitReached={(data.network?.nodes.length ?? 0) >= 300}
              selectedCategory={
                highlightedCategory?.entityId === selected
                  ? highlightedCategory.category
                  : null
              }
              selectedScope={relationScope}
              onScopeChange={setRelationScope}
              visibleEdges={data.network.edges}
              onHighlightCategory={(category) => {
                setHighlightedCategory({ entityId: selected, category });
                setHighlightedRelation(null);
              }}
              highlightedRelationId={highlightedRelation?.id}
              onHighlightRelation={(row) =>
                setHighlightedRelation((current) =>
                  current?.id === row.id ? null : row,
                )
              }
              onClose={() => setSelected(null)}
              onOpenDocument={(id) => onNavigate(`/knowledge/${id}`)}
              onOpenChunk={openChunk}
              onFocus={explorer.expand}
            />
          )}
        </div>
      </GraphWorkspace>
    </div>
  );
}
