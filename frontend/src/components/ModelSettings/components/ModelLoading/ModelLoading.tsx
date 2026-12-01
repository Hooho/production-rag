import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../LoadingSkeleton/LoadingSkeleton";

export function ModelLoading() {
  return (
    <LoadingSkeleton
      className="settings-loading settings-model-loading"
      label="正在加载模型设置"
    >
      <div className="settings-current-skeleton">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <SkeletonBlock className="skeleton-line-short" />
      <div className="settings-provider-skeleton">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <SkeletonBlock className="settings-form-skeleton" />
      <SkeletonBlock className="settings-form-skeleton" />
      <SkeletonBlock className="settings-form-skeleton" />
    </LoadingSkeleton>
  );
}
