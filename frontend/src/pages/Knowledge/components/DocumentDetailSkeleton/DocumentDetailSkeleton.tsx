import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

export function DocumentDetailSkeleton() {
  return (
    <LoadingSkeleton
      className="document-detail-page document-detail-skeleton"
      label="正在加载文档详情"
    >
      <SkeletonBlock className="skeleton-line-short" />
      <div className="document-detail-skeleton-heading">
        <div>
          <SkeletonBlock className="skeleton-title" />
          <SkeletonBlock className="skeleton-line" />
        </div>
        <div>
          <SkeletonBlock className="skeleton-button" />
          <SkeletonBlock className="skeleton-button" />
        </div>
      </div>
      <SkeletonBlock className="document-detail-skeleton-permission" />
      <div className="document-detail-tabs">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <div className="document-chunks-panel document-chunk-loading">
        <SkeletonBlock className="skeleton-line-short" />
        <SkeletonBlock className="document-chunk-skeleton-row" />
        <SkeletonBlock className="document-chunk-skeleton-row" />
        <SkeletonBlock className="document-chunk-skeleton-row" />
      </div>
    </LoadingSkeleton>
  );
}

// 分块分页请求时用固定高度的占位行，保留当前详情页的节奏，不让内容区闪成一条文字。
