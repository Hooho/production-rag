import type {
  DocumentGraphData,
  GraphView,
} from "../../../../../../types/api/graphBrowse";
import { graphHops } from "../../../../../../utils/graphHops";
import Table from "../../../../../../components/Table/Table";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import { GraphExplorerControls } from "../../../../../../components/GraphExplorerControls/GraphExplorerControls";
import { GraphView as NetworkView } from "../../../../../../components/GraphView/GraphView";
import { GraphHistoryControls } from "../../../../../../components/GraphHistoryControls/GraphHistoryControls";
import { GraphRelationPanel } from "../../../../../../components/GraphRelationPanel/GraphRelationPanel";
import { GraphEntityPanel } from "../../../../../../components/GraphEntityPanel/GraphEntityPanel";
import { DocumentGraphNetworkSummary } from "../../../DocumentGraphNetworkSummary/DocumentGraphNetworkSummary";
import { DocumentGraphEntityTable } from "../../../DocumentGraphEntityTable/DocumentGraphEntityTable";
import { DocumentGraphRelationTable } from "../../../DocumentGraphRelationTable/DocumentGraphRelationTable";
import { DocumentGraphMergeTable } from "../../../DocumentGraphMergeTable/DocumentGraphMergeTable";
import type { useDocumentGraphMergeReview } from "../../../DocumentGraphMergeTable/useDocumentGraphMergeReview";
import type { useDocumentGraphSelection } from "../../useDocumentGraphSelection";

export function DocumentGraphWorkspaceBody({
  data,
  view,
  selection,
  mergeReview,
  busy,
  switching,
  documentId,
  versionId,
  setView,
  onPage,
  onOpenChunk,
  onOpenReview,
}: {
  data: DocumentGraphData;
  view: GraphView;
  selection: ReturnType<typeof useDocumentGraphSelection>;
  mergeReview: ReturnType<typeof useDocumentGraphMergeReview>;
  busy: boolean;
  switching: boolean;
  documentId: string;
  versionId: string | null;
  setView: (view: GraphView) => void;
  onPage: (page: number) => void;
  onOpenChunk: (chunkId: string, position: number) => void;
  onOpenReview: () => void;
}) {
  const {
    explorer,
    hopRoot,
    setHopRoot,
    selected,
    setSelected,
    highlightedCategory,
    setHighlightedCategory,
    highlightedRelation,
    setHighlightedRelation,
    selectedEdge,
    setSelectedEdge,
    knownNames,
    relationScope,
    setRelationScope,
    history,
  } = selection;
  const hopInfo = graphHops(data.network, hopRoot);

  return (
    <>
      {view === "network" && (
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
      )}
      <div
        className={`graph-workspace-body${selected || selectedEdge ? " graph-body" : ""}`}
      >
        <div>
          {switching && (
            <LoadingSkeleton className="graph-switch-skeleton" label="正在加载">
              {view === "network" ? (
                <SkeletonBlock className="graph-switch-skeleton-canvas" />
              ) : (
                <Table
                  loading
                  columnCount={view === "entities" ? 5 : 6}
                  className="graph-table"
                />
              )}
            </LoadingSkeleton>
          )}
          {!switching && view === "network" && data.network && (
            <>
              <NetworkView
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
                emptyText={busy ? "建图完成后显示" : "没有抽出实体"}
              />
              <DocumentGraphNetworkSummary network={data.network} />
            </>
          )}
          {!switching && view === "entities" && data.entities && (
            <DocumentGraphEntityTable
              result={data.entities}
              onPage={onPage}
              onSelect={setSelected}
            />
          )}
          {!switching && view === "relations" && data.relations && (
            <DocumentGraphRelationTable
              result={data.relations}
              onPage={onPage}
              onSelect={setSelected}
              onOpenChunk={onOpenChunk}
            />
          )}
          {!switching && view === "merges" && data.merges && (
            <DocumentGraphMergeTable
              result={data.merges}
              onPage={onPage}
              onSelect={setSelected}
              onOpenChunk={onOpenChunk}
              onOpenReview={onOpenReview}
              mergeReview={mergeReview}
            />
          )}
        </div>
        {selectedEdge && (
          <GraphRelationPanel
            edge={selectedEdge}
            documentId={documentId}
            version={versionId}
            category={selectedEdge.categories[0]}
            onClose={() => setSelectedEdge(null)}
            onOpenChunk={(chunkId, position) => onOpenChunk(chunkId, position)}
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
            visibleEdges={view === "network" ? data.network?.edges : undefined}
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
            documentId={documentId}
            version={versionId}
            onClose={() => setSelected(null)}
            onOpenChunk={(chunkId, position) => onOpenChunk(chunkId, position)}
            onFocus={(id) => {
              setView("network");
              if (view !== "network") explorer.choose(id);
              else explorer.expand(id);
            }}
          />
        )}
      </div>
    </>
  );
}
