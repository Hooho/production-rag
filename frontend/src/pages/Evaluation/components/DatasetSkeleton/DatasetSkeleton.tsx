import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

// 评测集首屏读取期间使用题目卡片占位，加载完成后才显示真正的空集状态。
export function DatasetSkeleton() {
  return (
    <LoadingSkeleton className="ev-loading-panel" label="正在加载评测集">
      <div className="ev-skeleton-toolbar">
        <SkeletonBlock className="skeleton-line-long" />
        <SkeletonBlock className="skeleton-button" />
      </div>
      <div className="ev-skeleton-filter">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <SkeletonBlock className="ev-skeleton-question" />
      <SkeletonBlock className="ev-skeleton-question" />
      <SkeletonBlock className="ev-skeleton-question" />
    </LoadingSkeleton>
  );
}
