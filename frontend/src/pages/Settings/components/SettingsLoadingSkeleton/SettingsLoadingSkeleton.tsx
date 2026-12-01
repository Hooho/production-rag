import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

// 设置子页首次读取时使用表单和列表骨架；原来的空字段会让用户误以为配置丢失或列表为空。
export function SettingsLoadingSkeleton({
  kind,
}: {
  kind: "list" | "permissions";
}) {
  if (kind === "permissions") {
    return (
      <LoadingSkeleton className="settings-loading" label="正在加载数据权限">
        <SkeletonBlock className="skeleton-line-long" />
        <SkeletonBlock className="settings-permission-skeleton" />
        <SkeletonBlock className="settings-permission-skeleton" />
      </LoadingSkeleton>
    );
  }
  return (
    <LoadingSkeleton className="settings-loading" label="正在加载列表">
      <SkeletonBlock className="skeleton-line-short" />
      <SkeletonBlock className="settings-list-skeleton" />
      <SkeletonBlock className="settings-list-skeleton" />
      <SkeletonBlock className="settings-list-skeleton" />
    </LoadingSkeleton>
  );
}
