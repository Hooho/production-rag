import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

export function DocumentChunkSkeleton() {
  return (
    <LoadingSkeleton
      className="document-panel-empty document-chunk-loading"
      label="正在加载文档分块"
    >
      <SkeletonBlock className="skeleton-line-short" />
      <SkeletonBlock className="document-chunk-skeleton-row" />
      <SkeletonBlock className="document-chunk-skeleton-row" />
      <SkeletonBlock className="document-chunk-skeleton-row" />
    </LoadingSkeleton>
  );
}

// 展示文档列表：每份文档一行，显示当前版本号，以及比当前版本更新、仍在处理或失败的版本。
