import { useEffect, useMemo, useState } from "react";
import {
  getRuntimeSettings,
  saveRuntimeSettings,
} from "../../../dao/runtimeSettings";
import type {
  RuntimeSettingItem,
  RuntimeSettingValue,
  RuntimeSettingsView,
} from "../../../types/api/runtimeSettings";
import { applyTheme } from "../../../utils/theme";
import type { ShowToast } from "../../../types/toast";
import { settingLabel } from "../../../utils/runtimeSettings/settingMetadata";
import { choiceLabel } from "../formatSetting";

export function useRuntimeSettings(onToast: ShowToast) {
  const [data, setData] = useState<RuntimeSettingsView | null>(null);
  // 每组各自的未保存修改：{参数: 新值}，null 表示恢复默认。
  const [drafts, setDrafts] = useState<
    Record<string, Record<string, RuntimeSettingValue | null>>
  >({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    getRuntimeSettings()
      .then(setData)
      .catch((reason: Error) => onToast("error", reason.message));
  }, []);

  const byKey = useMemo(
    () =>
      Object.fromEntries((data?.items ?? []).map((item) => [item.key, item])),
    [data],
  );

  function current(key: string) {
    for (const draft of Object.values(drafts)) {
      if (key in draft) return draft[key] === null ? null : draft[key];
    }
    return byKey[key]?.value;
  }

  // 这一项现在为什么不生效：按生效条件（后端 REQUIRES）和当前取值（含没保存的修改）逐条判断，改了依赖的项立刻更新。
  function inactiveReasons(item: RuntimeSettingItem) {
    return (item.requires ?? [])
      .filter((rule) => {
        const actual = current(rule.key);
        return (actual ?? byKey[rule.key]?.default) !== rule.equals;
      })
      .map((rule) => {
        const label = settingLabel(rule.key);
        if (typeof rule.equals === "boolean")
          return rule.equals
            ? `「${label}」关闭，这一项不生效`
            : `「${label}」打开，这一项不生效`;
        const actual = current(rule.key) ?? byKey[rule.key]?.default;
        return `「${label}」是「${choiceLabel(actual)}」，这一项不生效；只在「${choiceLabel(rule.equals)}」时生效`;
      });
  }

  function change(
    group: string,
    key: string,
    value: RuntimeSettingValue | null,
  ) {
    setDrafts((all) => {
      const draft = { ...(all[group] ?? {}) };
      const item = byKey[key];
      if (
        value !== null &&
        item &&
        value === item.value &&
        item.source === "settings"
      )
        delete draft[key];
      else if (value !== null && item && value === item.value)
        delete draft[key];
      else draft[key] = value;
      return { ...all, [group]: draft };
    });
  }

  async function save(group: string) {
    const changes = drafts[group] ?? {};
    setSaving(group);
    try {
      const value = await saveRuntimeSettings(changes);
      setData(value);
      // 改了界面配色就在当前页面立即切换。
      const theme = value.items.find((item) => item.key === "ui_theme");
      if (theme) applyTheme(String(theme.value));
      setDrafts((all) => ({ ...all, [group]: {} }));
      onToast(
        "success",
        value.changed?.length
          ? `已保存 ${value.changed.length} 项，${value.cache_seconds} 秒内所有服务生效`
          : "没有需要保存的修改",
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(null);
    }
  }

  function discard(group: string) {
    setDrafts((all) => ({ ...all, [group]: {} }));
  }

  return {
    data,
    byKey,
    drafts,
    saving,
    current,
    inactiveReasons,
    change,
    save,
    discard,
  };
}
