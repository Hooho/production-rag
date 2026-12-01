import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

export function InspectionSkeleton() {
  return (
    <LoadingSkeleton className="inspection-skeleton" label="正在加载巡检问题">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="inspection-skeleton-row">
          <SkeletonBlock className="skeleton-line-short" />
          <SkeletonBlock className="skeleton-line" />
        </div>
      ))}
    </LoadingSkeleton>
  );
}

// 信号计数显示成小标签，按次数从多到少。
