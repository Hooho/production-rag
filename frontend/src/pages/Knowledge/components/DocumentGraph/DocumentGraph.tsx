import type { ReviewStep } from "../../utils/graphReviewSteps";
import { DocumentGraphBuildActions } from "../DocumentGraphBuildActions/DocumentGraphBuildActions";
import { DocumentGraphEmptyBuild } from "../DocumentGraphEmptyBuild/DocumentGraphEmptyBuild";
import { DocumentChunkDialog } from "../../../../components/DocumentChunkDialog/DocumentChunkDialog";
import type { ChunkTarget } from "../../../../types/documentChunk";
import { GraphChunkDetails } from "../GraphChunkDetails/GraphChunkDetails";
import { GraphVersionBar } from "../GraphVersionBar/GraphVersionBar";
import { useState } from "react";
import type { GraphView as GraphViewName } from "../../../../types/api/graphBrowse";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { GraphBuildDialog } from "../../../../components/GraphBuildDialog/GraphBuildDialog";
import { GraphWorkspace } from "../../../../components/GraphWorkspace/GraphWorkspace";
import { DocumentGraphSummary } from "../DocumentGraphSummary/DocumentGraphSummary";
import { DocumentGraphBuildHistory } from "../DocumentGraphBuildHistory/DocumentGraphBuildHistory";
import { LatestGraphBuildFailure } from "../LatestGraphBuildFailure/LatestGraphBuildFailure";
import { useDocumentGraphMergeReview } from "../DocumentGraphMergeTable/useDocumentGraphMergeReview";
import { useDocumentGraphData } from "../../hooks/useDocumentGraphData";
import type { ShowToast } from "../../../../types/toast";
import { DocumentGraphToolbar } from "../DocumentGraphToolbar/DocumentGraphToolbar";
import { useDocumentGraphSelection } from "./useDocumentGraphSelection";
import { DocumentGraphWorkspaceBody } from "./components/DocumentGraphWorkspaceBody/DocumentGraphWorkspaceBody";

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
  const selection = useDocumentGraphSelection(
    document.document_id,
    entityType,
    category,
  );
  const { explorer, knownNames } = selection;
  const { focus, center, limit } = explorer;
  const documentId = document.document_id;
  const {
    data,
    error,
    tick,
    refresh,
    versionId,
    setVersionId,
    switching,
    busy,
    stopping,
    retry,
    stop,
  } = useDocumentGraphData({
    documentId,
    view,
    page,
    search,
    entityType,
    category,
    focus,
    center,
    limit,
    networkSearch: explorer.search,
    onToast,
  });
  const [dialog, setDialog] = useState(false);
  const [chunkDetails, setChunkDetails] = useState(false);
  // 合并记录里标记撤销：只改二次检查的决定，攒起来到第 4 步一起确认、写入图谱。
  const [reviewOpenAt, setReviewOpenAt] = useState<{
    step: ReviewStep;
    key: number;
  } | null>(null);
  const mergeReview = useDocumentGraphMergeReview(
    documentId,
    tick,
    onToast,
    refresh,
  );

  for (const node of data?.network?.nodes ?? [])
    knownNames.current.set(node.id, node.name);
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
        refresh();
      }}
      onToast={onToast}
    />
  );
  if (!build) {
    return (
      <div className="graph-panel">
        <DocumentGraphEmptyBuild
          autoBuild={!!data.settings?.enabled}
          processed={data.processed}
          canManage={data.can_build}
          canStart={canStart}
          onStart={() => setDialog(true)}
        />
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
          onChanged={refresh}
          onToast={onToast}
        />
      )}
      {newestFailed && <LatestGraphBuildFailure build={newestFailed} />}
      <div className="graph-summary">
        <DocumentGraphSummary build={build} stats={stats} busy={busy} />
        <DocumentGraphBuildActions
          documentId={documentId}
          build={build}
          tick={tick}
          canStart={canStart}
          canManage={data.can_build}
          busy={busy}
          stopping={stopping}
          reviewOpenAt={reviewOpenAt}
          refresh={refresh}
          onOpenChunks={() => setChunkDetails(true)}
          onStart={() => setDialog(true)}
          onStop={stop}
          onRetry={retry}
        />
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
        <DocumentGraphToolbar
          view={view}
          stats={stats}
          entityType={entityType}
          category={category}
          query={query}
          onViewChange={(value) => {
            setView(value);
            setPage(1);
          }}
          onEntityTypeChange={(value) => {
            setEntityType(value);
            setPage(1);
          }}
          onCategoryChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
          onQueryChange={setQuery}
          onSearch={() => {
            setSearch(query.trim());
            setPage(1);
          }}
        />
        <DocumentGraphWorkspaceBody
          data={data}
          view={view}
          selection={selection}
          mergeReview={mergeReview}
          busy={busy}
          switching={switching}
          documentId={documentId}
          versionId={versionId}
          setView={setView}
          onPage={setPage}
          onOpenChunk={onOpenChunk}
          onOpenReview={() => setReviewOpenAt({ step: 4, key: Date.now() })}
        />
      </GraphWorkspace>
      {dialogNode}
    </div>
  );
}
