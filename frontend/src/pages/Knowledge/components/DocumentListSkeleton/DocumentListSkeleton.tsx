import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

export function DocumentListSkeleton() {
  return (
    <LoadingSkeleton
      className="documents-list-card document-list-skeleton"
      label="正在加载文档列表"
    >
      <div className="documents-list-heading">
        <div>
          <SkeletonBlock className="skeleton-title" />
          <SkeletonBlock className="skeleton-line-short" />
        </div>
        <SkeletonBlock className="skeleton-button" />
      </div>
      <div className="document-list-items">
        <SkeletonBlock className="document-list-skeleton-row" />
        <SkeletonBlock className="document-list-skeleton-row" />
        <SkeletonBlock className="document-list-skeleton-row" />
        <SkeletonBlock className="document-list-skeleton-row" />
      </div>
    </LoadingSkeleton>
  );
}

// 文档详情按路由单独读取；保留详情页骨架，避免从列表切换时出现一块孤立的读取文字。
