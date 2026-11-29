import type { ShowToast } from "../../types/toast";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../LoadingSkeleton/LoadingSkeleton";
import { SettingsGroup } from "./components/SettingsGroup/SettingsGroup";
import { SettingsHistory } from "./components/SettingsHistory/SettingsHistory";
import { useRuntimeSettings } from "./hooks/useRuntimeSettings";
import "./SystemSettings.css";
import "./components/SettingRow/SettingRow.css";
import "./components/SettingsGroup/SettingsCard.css";
import "./components/SettingRow/SettingControl.css";
import "./components/SettingsGroup/SettingsGroup.css";
import "./components/SettingsHistory/SettingsHistory.css";
import "./SystemSettingsResponsive.css";

// 「系统管理」页的「RAG 配置」（检索、回答流程、对话记忆、安全检查、知识巡检、模型服务）和「设置」页的「系统配置」（通用）共用这个组件，按 page 只显示对应的组。
// 每一项写明作用、默认值为什么是这个值、改了会怎样、什么时候生效；后端定义在 app/runtime_config.py。
export default function SystemSettings({
  page,
  onToast,
}: {
  page: "rag" | "system";
  onToast: ShowToast;
}) {
  const {
    data,
    byKey,
    drafts,
    saving,
    current,
    inactiveReasons,
    change,
    save,
    discard,
  } = useRuntimeSettings(onToast);
  if (!data)
    return (
      <div className="settings-panel">
        <LoadingSkeleton label="正在加载配置">
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line-short" />
        </LoadingSkeleton>
      </div>
    );
  return (
    <div className="settings-panel sys-root">
      <p className="settings-hint sys-lead">
        {page === "rag"
          ? "影响检索和回答效果的参数，改了会改变评测分数。"
          : "和 RAG 效果无关的系统设置。"}
        没改过的项用代码默认值。保存后 {data.cache_seconds} 秒内 api 和 worker
        都会生效，不用重启。向量模型、重排模型、数据库连接等改了需要重建数据或重启的配置，在
        .env 里。
      </p>
      {Object.entries(data.groups)
        .filter(([group]) => (data.pages?.[group] ?? "rag") === page)
        .map(([group, title]) => (
          <SettingsGroup
            key={group}
            group={group}
            title={title}
            items={data.items.filter((item) => item.group === group)}
            cards={data.cards}
            draft={drafts[group] ?? {}}
            saving={saving === group}
            current={current}
            inactiveReasons={inactiveReasons}
            onChange={(key, value) => change(group, key, value)}
            onDiscard={() => discard(group)}
            onSave={() => void save(group)}
          />
        ))}
      <SettingsHistory data={data} byKey={byKey} page={page} />
    </div>
  );
}
