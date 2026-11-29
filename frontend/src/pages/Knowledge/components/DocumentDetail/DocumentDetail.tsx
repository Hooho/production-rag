import { DocumentChunkCard } from "../../../../components/DocumentChunkCard/DocumentChunkCard";
import { type ReactNode } from "react";
import type { ChunkGraphStatus } from "../../../../types/api/graphChunkTypes";
import type {
  ChunkSource,
  DocumentChunkPage,
} from "../../../../types/api/documentChunks";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { DocumentChunkSkeleton } from "../DocumentChunkSkeleton/DocumentChunkSkeleton";
import { VersionHistory } from "../VersionHistory/VersionHistory";
import { DocumentMetadataPanel } from "../DocumentMetadataPanel/DocumentMetadataPanel";
import { ContextMissingBanner } from "../ContextMissingBanner/ContextMissingBanner";
import { DocumentTrace } from "../DocumentTrace/DocumentTrace";
import type { DetailTab } from "../../utils/documentStatus";
import { documentProcessLabel } from "../../utils/documentStatus";
import { documentChunkCount } from "../../utils/documentStatus";
import { pageNumbers } from "../../utils/documentStatus";
import { DocumentDetailHeading } from "../DocumentDetailHeading/DocumentDetailHeading";

export function DocumentDetail({
  document,
  tab,
  chunkData,
  chunkLoading,
  expandedChunks,
  onTabChange,
  onPageChange,
  onToggleChunk,
  onBack,
  onDelete,
  onRetry,
  onRetryContexts,
  onUploadVersion,
  onSelectVersion,
  permission,
  chunkSource,
  onSourceChange,
  chunkGraphStatus,
  onGraphStatusChange,
  onRetryChunkGraph,
  onRetryGraph,
  onRetryReview,
  onReviewChanged,
  graphPanel,
}: {
  chunkSource: ChunkSource | null;
  onSourceChange: (source: ChunkSource | null) => void;
  chunkGraphStatus: ChunkGraphStatus | null;
  onGraphStatusChange: (status: ChunkGraphStatus | null) => void;
  onRetryChunkGraph: (chunkId: string) => void;
  onRetryGraph: (buildId?: string) => Promise<void>;
  onRetryReview: () => Promise<void>;
  onReviewChanged: () => void;
  graphPanel: ReactNode;
  permission: ReactNode;
  onRetry: () => void;
  onRetryContexts: () => void;
  document: DocumentStatus;
  tab: DetailTab;
  chunkData: DocumentChunkPage | null;
  chunkLoading: boolean;
  expandedChunks: Record<string, boolean>;
  onTabChange: (tab: DetailTab) => void;
  onPageChange: (page: number) => void;
  onToggleChunk: (chunkId: string) => void;
  onBack: () => void;
  onDelete: () => void;
  onUploadVersion: () => void;
  onSelectVersion: (documentId: string) => void;
}) {
  // 进度只在“处理流程”标签页上显示；顶部统计卡片原来的“处理阶段”已去掉，避免同一进度出现两次。
  const processLabel = documentProcessLabel(document);
  // 筛选时 total 只是筛选后的数量，分块总数用两类之和。
  const counts = chunkData?.source_counts;
  const totalChunks = chunkData
    ? chunkData.source && counts
      ? counts.reused + counts.computed
      : chunkData.graph_status
        ? documentChunkCount(document)
        : chunkData.total
    : documentChunkCount(document);
  // 建过图的版本才显示按抽取状态筛选。
  const graphCounts = chunkData?.graph ? chunkData.graph_counts : null;
  // 这个版本记录了每个分片的来源（复用或新计算）才显示筛选；第一版全部是新计算，也不显示。
  const showSourceFilter = Boolean(counts && counts.reused > 0);
  const averageLength = chunkData?.average_length ?? 0;
  const page = chunkData?.page ?? 1;
  const totalPages = chunkData?.total_pages ?? 0;
  const hasPrevious = page > 1;
  const hasNext = totalPages > 0 && page < totalPages;
  const chunkPages = pageNumbers(totalPages, page);
  return (
    <section className="document-detail-page">
      <DocumentDetailHeading
        document={document}
        onBack={onBack}
        onSelectVersion={onSelectVersion}
        onUploadVersion={onUploadVersion}
        onDelete={onDelete}
      />
      {permission}
      <div className="document-detail-body">
        <DocumentMetadataPanel document={document} />
        <div className="document-detail-tabs">
          <button
            className={tab === "chunks" ? "active" : ""}
            onClick={() => onTabChange("chunks")}
          >
            分块 <span>{totalChunks}</span>
          </button>
          <button
            className={tab === "trace" ? "active" : ""}
            onClick={() => onTabChange("trace")}
          >
            处理流程 <span>{processLabel}</span>
          </button>
          <button
            className={tab === "versions" ? "active" : ""}
            onClick={() => onTabChange("versions")}
          >
            版本历史 <span>{document.versions?.length ?? 0}</span>
          </button>
          <button
            className={tab === "graph" ? "active" : ""}
            onClick={() => onTabChange("graph")}
          >
            实体关系
          </button>
        </div>
        {tab === "chunks" ? (
          <div className="document-chunks-panel">
            <div className="document-panel-heading">
              <strong>全部分块</strong>
              {showSourceFilter && counts && (
                <div className="chunk-source-filter">
                  {(
                    [
                      [null, "全部", counts.reused + counts.computed],
                      ["reused", "复用上一版本", counts.reused],
                      ["computed", "新计算", counts.computed],
                    ] as Array<[ChunkSource | null, string, number]>
                  ).map(([value, label, count]) => (
                    <button
                      key={label}
                      className={chunkSource === value ? "active" : ""}
                      onClick={() => onSourceChange(value)}
                    >
                      {label} <span>{count}</span>
                    </button>
                  ))}
                </div>
              )}
              {graphCounts && (
                <div className="chunk-source-filter">
                  {(
                    [
                      [null, "全部抽取状态", null],
                      ["extracted", "新抽取", graphCounts.extracted],
                      ["reused", "复用", graphCounts.reused],
                      ["failed", "抽取失败", graphCounts.failed],
                      ["empty", "没抽出实体", graphCounts.empty],
                    ] as Array<[ChunkGraphStatus | null, string, number | null]>
                  ).map(([value, label, count]) => (
                    <button
                      key={label}
                      className={chunkGraphStatus === value ? "active" : ""}
                      onClick={() => onGraphStatusChange(value)}
                    >
                      {label} {count !== null && <span>{count}</span>}
                    </button>
                  ))}
                </div>
              )}
              <span>
                {totalPages > 0
                  ? `第 ${page} 页 / 共 ${totalPages} 页`
                  : document.status === "superseded"
                    ? "该版本分块已清理"
                    : document.status === "rejected"
                      ? "审核未通过，分块已清理"
                      : document.status === "failed"
                        ? "处理失败"
                        : "等待解析完成"}
              </span>
            </div>
            <ContextMissingBanner
              document={document}
              onRetry={onRetryContexts}
            />
            {chunkLoading ? (
              <DocumentChunkSkeleton />
            ) : chunkData && chunkData.chunks.length > 0 ? (
              <>
                <div className="document-chunks-list">
                  {chunkData.chunks.map((chunk) => (
                    <DocumentChunkCard
                      key={chunk.chunk_id}
                      chunk={chunk}
                      expanded={Boolean(expandedChunks[chunk.chunk_id])}
                      onToggle={() => onToggleChunk(chunk.chunk_id)}
                      onRetryGraph={
                        document.can_edit !== false
                          ? onRetryChunkGraph
                          : undefined
                      }
                    />
                  ))}
                </div>
                <div className="document-pagination">
                  <small>每页 10 段，可浏览全部分块</small>
                  <div className="document-page-buttons">
                    <button
                      disabled={!hasPrevious}
                      onClick={() => onPageChange(page - 1)}
                    >
                      ‹
                    </button>
                    {chunkPages.map((item, index) =>
                      item === "ellipsis" ? (
                        <span key={`ellipsis-${index}`}>…</span>
                      ) : (
                        <button
                          className={item === page ? "active" : ""}
                          key={item}
                          onClick={() => onPageChange(item)}
                        >
                          {item}
                        </button>
                      ),
                    )}
                    <button
                      disabled={!hasNext}
                      onClick={() => onPageChange(page + 1)}
                    >
                      ›
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="document-panel-empty">
                {document.status.startsWith("ready")
                  ? "文档没有可展示的分块"
                  : document.status === "superseded"
                    ? "该版本已被新版本取代，分块已清理，版本记录和原文件仍保留"
                    : document.status === "rejected"
                      ? `这一版没有通过公开审核，分块已清理，当前版本不受影响。${document.error ?? ""}`
                      : "分块将在解析完成后显示"}
              </div>
            )}
          </div>
        ) : tab === "graph" ? (
          <div className="document-chunks-panel">{graphPanel}</div>
        ) : tab === "versions" ? (
          <div className="document-chunks-panel">
            <div className="document-panel-heading">
              <strong>版本历史</strong>
              <span>检索只使用当前版本</span>
            </div>
            <VersionHistory document={document} onSelect={onSelectVersion} />
          </div>
        ) : (
          <div className="document-trace-panel">
            <DocumentTrace
              documentId={document.document_id}
              onReviewChanged={onReviewChanged}
              steps={document.steps}
              onRetryReview={
                document.can_edit !== false ? onRetryReview : undefined
              }
              onRetryGraph={
                document.can_edit !== false ? onRetryGraph : undefined
              }
              missingContexts={document.context_missing ?? 0}
              onRetry={
                document.status === "failed" && document.can_edit !== false
                  ? onRetry
                  : undefined
              }
              onRetryContexts={
                document.status.startsWith("ready") &&
                document.can_edit !== false
                  ? onRetryContexts
                  : undefined
              }
            />
          </div>
        )}
      </div>
    </section>
  );
}

// 上传弹窗：从详情页进入时固定为"上传新版本"；从列表进入且与已有文档同名时，必须选择作为新版本还是新文档。
