import Table from "../../../../components/Table/Table";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

export function RunHistorySkeleton() {
  return (
    <LoadingSkeleton className="ev-loading-panel" label="正在加载评测记录">
      <div className="ev-skeleton-toolbar">
        <SkeletonBlock className="skeleton-title" />
        <SkeletonBlock className="skeleton-button" />
      </div>
      <Table loading columnCount={10} className="diag-table ev-table" />
    </LoadingSkeleton>
  );
}
