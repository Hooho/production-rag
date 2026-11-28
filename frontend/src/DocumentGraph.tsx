import Table from "./components/Table/Table";
import { graphHops } from "./utils/graphHops";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "./components/LoadingSkeleton/LoadingSkeleton";
import type { ReviewStep } from "./pages/Knowledge/utils/graphReviewSteps";
import { GraphReviewPanel } from "./pages/Knowledge/components/GraphReviewPanel/GraphReviewPanel";
import { errorText } from "./components/Toast/Toast";
import { GraphHistoryControls, useGraphHistory } from "./GraphHistory";
import { DocumentChunkDialog, type ChunkTarget } from "./DocumentChunkDialog";
import { GraphChunkDetails } from "./GraphChunkDetails";
import { GraphRelationPanel } from "./GraphRelationPanel";
import { GraphVersionBar } from "./pages/Knowledge/components/GraphVersionBar/GraphVersionBar";
import type { GraphEdge, GraphRelationRow } from "./dao/graphBrowse";
import { useEffect, useRef, useState } from "react";
import {
  getDocumentGraph,
  type DocumentGraphData,
  type GraphView as GraphViewName,
} from "./dao/graphBrowse";
import {
  retryDocumentGraph,
  stopDocumentGraph,
  type GraphBuild,
} from "./dao/graphBuild";
import type { DocumentStatus } from "./dao/documentTypes";
import { GraphBuildDialog } from "./components/GraphBuildDialog/GraphBuildDialog";
import { GraphEntityPanel } from "./GraphEntityPanel";
import { GraphWorkspace } from "./components/GraphWorkspace/GraphWorkspace";
import { GraphExplorerControls } from "./components/GraphExplorerControls/GraphExplorerControls";
import { useGraphExplorer } from "./hooks/useGraphExplorer";
import { GraphView } from "./GraphView";
import { DocumentGraphSummary } from "./pages/Knowledge/components/DocumentGraphSummary/DocumentGraphSummary";
import { DocumentGraphBuildHistory } from "./pages/Knowledge/components/DocumentGraphBuildHistory/DocumentGraphBuildHistory";
import { LatestGraphBuildFailure } from "./pages/Knowledge/components/LatestGraphBuildFailure/LatestGraphBuildFailure";
import { DocumentGraphEntityTable } from "./pages/Knowledge/components/DocumentGraphEntityTable/DocumentGraphEntityTable";
import { DocumentGraphRelationTable } from "./pages/Knowledge/components/DocumentGraphRelationTable/DocumentGraphRelationTable";
import { DocumentGraphMergeTable } from "./pages/Knowledge/components/DocumentGraphMergeTable/DocumentGraphMergeTable";
import { useDocumentGraphMergeReview } from "./pages/Knowledge/components/DocumentGraphMergeTable/useDocumentGraphMergeReview";

type ShowToast = (kind: "success" | "error", message: string) => void;

const VIEWS: [GraphViewName, string][] = [
  ["network", "图"],
  ["entities", "实体表"],
  ["relations", "关系表"],
  ["merges", "合并记录"],
];

export function isBuildBusy(build: GraphBuild | null | undefined) {
  return (
    build?.status === "queued" ||
    build?.status === "running" ||
    build?.status === "awaiting_review"
  );
}

// 文档详情的「实体关系」页签：这个版本最近一次建图的概览、图、实体表、关系表、合并记录（第 1 期只能查看）。
export function DocumentGraph({
  document,
  onToast,
}: {
  document: DocumentStatus;
  onToast: ShowToast;
}) {
  const [chunkTarget, setChunkTarget] = useState<ChunkTarget | null>(null);
  const onOpenChunk = (chunkId: string, position: number) =>
    setChunkTarget({ documentId: document.document_id, chunkId, position });
  const [view, setView] = useState<GraphViewName>("network");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [highlightedCategory, setHighlightedCategory] = useState<{
    entityId: string;
    category: string | null;
  } | null>(null);
  const explorer = useGraphExplorer(highlightedCategory);
  const { focus, center, limit } = explorer;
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
    JSON.stringify([document.document_id, entityType, category]),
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
  const [data, setData] = useState<DocumentGraphData | null>(null);
  const hopInfo = graphHops(data?.network, hopRoot);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(false);
  const [chunkDetails, setChunkDetails] = useState(false);
  const [tick, setTick] = useState(0);
  const [stopping, setStopping] = useState(false);
  const documentId = document.document_id;
  // 正在查看的图谱版本；null 表示生效版本（默认）。
  const [versionId, setVersionId] = useState<string | null>(null);
  useEffect(() => setVersionId(null), [documentId]);
  // 合并记录里标记撤销：只改二次检查的决定，攒起来到第 4 步一起确认、写入图谱。
  const [reviewOpenAt, setReviewOpenAt] = useState<{
    step: ReviewStep;
    key: number;
  } | null>(null);
  const mergeReview = useDocumentGraphMergeReview(
    documentId,
    tick,
    onToast,
    () => setTick((value) => value + 1),
  );

  // 切换页签、翻页、搜索时，新数据回来之前显示占位骨架；建图进度轮询（tick）不算，避免每 3 秒闪一次。
  // 图视图里展开邻居、换中心不显示骨架（画布会整块闪掉），只在切到图时显示一次。
  const requestKey = JSON.stringify(
    view === "network"
      ? [documentId, view, versionId]
      : [documentId, view, page, search, entityType, category, versionId],
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const switching = loadedKey !== requestKey;
  useEffect(() => {
    let cancelled = false;
    getDocumentGraph(documentId, {
      view,
      page,
      q: view === "network" ? explorer.search : search,
      type: entityType,
      category,
      focus,
      center,
      limit,
      version: versionId,
    })
      .then((value) => {
        if (!cancelled) {
          setData(value);
          setLoadedKey(requestKey);
          setError("");
        }
      })
      .catch((reason: Error) => {
        if (cancelled) return;
        // 查看的版本被清理掉了（只保留最近几个）：回到生效版本。
        if (versionId) {
          onToast("error", `${reason.message}，已回到生效版本`);
          setVersionId(null);
          return;
        }
        setLoadedKey(requestKey);
        setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [
    documentId,
    view,
    page,
    search,
    entityType,
    category,
    focus,
    center,
    limit,
    explorer.search,
    versionId,
    tick,
  ]);
  for (const node of data?.network?.nodes ?? [])
    knownNames.current.set(node.id, node.name);
  const busy = isBuildBusy(data?.build);
  // 建图进行中每 3 秒刷新一次进度。
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 3000);
    return () => window.clearInterval(timer);
  }, [busy]);

  async function retry() {
    try {
      await retryDocumentGraph(documentId);
      onToast("success", "已开始补跑失败的分片");
      setTick((value) => value + 1);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  async function stop() {
    if (!data?.build || stopping) return;
    setStopping(true);
    try {
      await stopDocumentGraph(documentId, data.build.id);
      onToast("success", "建图已停止，已保存的抽取结果保留，可以重新建图。");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setStopping(false);
      setTick((value) => value + 1);
    }
  }

  if (error) return <div className="document-panel-empty">{error}</div>;
  if (!data) return <div className="document-panel-empty">正在读取图谱…</div>;
  const build = data.build;
  const stats = data.stats;
  const canStart = data.can_build && data.processed && !busy;
  const dialogNode = dialog && (
    <GraphBuildDialog
      documentIds={[documentId]}
      title={`《${document.title}》v${document.version ?? 1}`}
      onClose={() => setDialog(false)}
      onStarted={() => {
        setDialog(false);
        setTick((value) => value + 1);
      }}
      onToast={onToast}
    />
  );
  if (!build) {
    return (
      <div className="graph-panel">
        <div className="document-panel-empty">
          <p>这个版本还没有建过图。</p>
          <p className="graph-note">
            建图会让模型逐片抽出实体和关系，再和其他文档里的同一个实体合并。只影响「实体关系」和「知识图谱」页面，不影响问答和评测。
            {data.settings?.enabled
              ? "这份文档上传时开启了图检索，处理完会自动建图。"
              : ""}
          </p>
          {canStart ? (
            <button className="primary-button" onClick={() => setDialog(true)}>
              建图
            </button>
          ) : !data.processed ? (
            <p className="graph-note">文档处理完成后才能建图。</p>
          ) : !data.can_build ? (
            <p className="graph-note">只有上传者和管理员可以建图。</p>
          ) : null}
        </div>
        {dialogNode}
      </div>
    );
  }
  // 最近一次建图失败、但下面显示的是另一次（生效中的）建图时，在顶部单独提示，
  // 否则失败只藏在折叠的建图记录里，看起来像是重建成功了却没有变化。
  const newest = data.history[0];
  const newestFailed =
    newest && newest.id !== build.id && newest.status === "failed"
      ? newest
      : null;
  return (
    <div className="graph-panel">
      {data.version && (data.versions?.length ?? 0) > 0 && (
        <GraphVersionBar
          documentId={documentId}
          versions={data.versions ?? []}
          shown={data.version}
          canManage={data.can_build}
          busy={busy}
          onSelect={setVersionId}
          onChanged={() => setTick((value) => value + 1)}
          onToast={onToast}
        />
      )}
      {newestFailed && <LatestGraphBuildFailure build={newestFailed} />}
      <div className="graph-summary">
        <DocumentGraphSummary build={build} stats={stats} busy={busy} />
        <div className="graph-actions">
          <GraphReviewPanel
            documentId={documentId}
            buildId={build.id}
            tick={tick}
            canRetry={!busy && data.can_build}
            onChanged={() => setTick((value) => value + 1)}
            openAt={reviewOpenAt}
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() => setChunkDetails(true)}
          >
            分片详情
          </button>
          {data.can_build && (
            <>
              {busy && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={stopping}
                  onClick={() => void stop()}
                >
                  {stopping ? "正在停止…" : "停止建图"}
                </button>
              )}
              {!busy && build.status !== "stopped" && build.failed > 0 && (
                <button
                  className="secondary-button"
                  onClick={() => void retry()}
                >
                  补跑失败的 {build.failed} 个分片
                </button>
              )}
              <button
                className="secondary-button"
                disabled={!canStart}
                onClick={() => setDialog(true)}
              >
                重新建图
              </button>
            </>
          )}
        </div>
      </div>
      {chunkTarget && (
        <DocumentChunkDialog
          target={chunkTarget}
          onClose={() => setChunkTarget(null)}
        />
      )}
      {chunkDetails && (
        <GraphChunkDetails
          key={build.id}
          documentId={documentId}
          buildId={build.id}
          tick={tick}
          busy={busy}
          onClose={() => setChunkDetails(false)}
          onOpenChunk={onOpenChunk}
        />
      )}
      {data.history.length > 1 && (
        <DocumentGraphBuildHistory history={data.history} />
      )}

      <GraphWorkspace enabled={view === "network"}>
        <div className="graph-filters">
          <div className="chunk-source-filter">
            {VIEWS.map(([value, label]) => (
              <button
                key={value}
                className={view === value ? "active" : ""}
                onClick={() => {
                  setView(value);
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {(view === "network" || view === "entities") && stats && (
            <select
              value={entityType ?? ""}
              onChange={(event) => {
                setEntityType(event.target.value || null);
                setPage(1);
              }}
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
              onChange={(event) => {
                setCategory(event.target.value || null);
                setPage(1);
              }}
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
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setSearch(query.trim());
                  setPage(1);
                }
              }}
              onBlur={() => {
                setSearch(query.trim());
                setPage(1);
              }}
            />
          )}
        </div>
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
              <LoadingSkeleton
                className="graph-switch-skeleton"
                label="正在加载"
              >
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
                  emptyText={busy ? "建图完成后显示" : "没有抽出实体"}
                />
                <p className="graph-note">
                  显示 {data.network.nodes.length} /{" "}
                  {data.network.total_entities} 个实体、
                  {data.network.edges.length} 条边（
                  {data.network.total_relations}{" "}
                  条关系，同一对实体之间按分类分线，同分类关系合并计数）。
                  {data.network.center_id
                    ? "当前为中心实体的一跳关系及手动展开的邻居。"
                    : `当前概览最多显示 ${data.network.limit} 个核心实体。`}
                </p>
              </>
            )}
            {!switching && view === "entities" && data.entities && (
              <DocumentGraphEntityTable
                result={data.entities}
                onPage={setPage}
                onSelect={setSelected}
              />
            )}
            {!switching && view === "relations" && data.relations && (
              <DocumentGraphRelationTable
                result={data.relations}
                onPage={setPage}
                onSelect={setSelected}
                onOpenChunk={onOpenChunk}
              />
            )}
            {!switching && view === "merges" && data.merges && (
              <DocumentGraphMergeTable
                result={data.merges}
                onPage={setPage}
                onSelect={setSelected}
                onOpenChunk={onOpenChunk}
                onOpenReview={() =>
                  setReviewOpenAt({ step: 4, key: Date.now() })
                }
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
              onOpenChunk={(chunkId, position) =>
                onOpenChunk(chunkId, position)
              }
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
              visibleEdges={
                view === "network" ? data.network?.edges : undefined
              }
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
              onOpenChunk={(chunkId, position) =>
                onOpenChunk(chunkId, position)
              }
              onFocus={(id) => {
                setView("network");
                if (view !== "network") explorer.choose(id);
                else explorer.expand(id);
              }}
            />
          )}
        </div>
      </GraphWorkspace>
      {dialogNode}
    </div>
  );
}
