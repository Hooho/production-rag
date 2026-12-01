import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

// 评测详情需要再次读取完整结果；先保留配置栏、页签和指标卡的轮廓，减少详情切换时的空白跳变。
export function RunDetailSkeleton() {
  return (
    <LoadingSkeleton
      className="ev-loading-panel ev-detail-skeleton"
      label="正在加载评测详情"
    >
      <SkeletonBlock className="skeleton-line-short" />
      <div className="ev-skeleton-config">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <div className="ev-skeleton-tabs">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <div className="ev-skeleton-cards">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <SkeletonBlock className="ev-skeleton-chart" />
    </LoadingSkeleton>
  );
}
