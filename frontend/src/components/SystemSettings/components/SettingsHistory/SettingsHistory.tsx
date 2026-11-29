import type {
  RuntimeSettingItem,
  RuntimeSettingsView,
} from "../../../../types/api/runtimeSettings";
import { settingLabel } from "../../../../utils/runtimeSettings/settingMetadata";
import { formatTime, formatValue } from "../../formatSetting";

export function SettingsHistory({
  data,
  byKey,
  page,
}: {
  data: RuntimeSettingsView;
  byKey: Record<string, RuntimeSettingItem>;
  page: "rag" | "system";
}) {
  // 最近修改只列本页签的参数。
  const pageOf = (key: string) =>
    data.pages?.[byKey[key]?.group ?? ""] ?? "rag";
  const history = data.history
    .map((entry) => ({
      ...entry,
      changes: entry.changes.filter((item) => pageOf(item.key) === page),
    }))
    .filter((entry) => entry.changes.length > 0);
  if (!history.length) return null;
  return (
    <section className="settings-section sys-group">
      <h2>最近修改</h2>
      <ul className="sys-history">
        {history.map((entry) => (
          <li key={entry.at}>
            <span className="sys-history-time">
              {formatTime(entry.at)} · {entry.by}
            </span>
            <span>
              {entry.changes
                .map(
                  (item) =>
                    `${settingLabel(item.key)}：${byKey[item.key] ? formatValue(byKey[item.key], item.before) : item.before} → ${byKey[item.key] ? formatValue(byKey[item.key], item.after) : item.after}`,
                )
                .join("；")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
