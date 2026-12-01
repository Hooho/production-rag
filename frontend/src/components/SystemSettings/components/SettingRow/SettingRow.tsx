import { useEffect, useState } from "react";
import { Tag } from "../../../Tag/Tag";
import type { Tone } from "../../../../types/tags";
import type {
  RuntimeSettingItem,
  RuntimeSettingValue,
} from "../../../../types/api/runtimeSettings";
import type { Impact } from "../../../../utils/runtimeSettings/types";
import { META } from "../../../../utils/runtimeSettings/settingMetadata";
import { choiceLabel, formatValue } from "../../formatSetting";

const IMPACT_TAGS: Record<Impact, { label: string; tone: Tone }> = {
  now: { label: "即时生效", tone: "success" },
  new_docs: { label: "只影响新文档", tone: "warning" },
  judgement: { label: "影响评测与巡检判断", tone: "accent" },
};

// 一项设置。reasons 是这一项现在不生效的原因（生效条件不满足）：有原因时整项置灰、不能修改，并逐条写出原因。
export function SettingRow({
  item,
  value,
  dirty,
  reasons,
  onChange,
}: {
  item: RuntimeSettingItem;
  value: RuntimeSettingValue | null | undefined;
  dirty: boolean;
  reasons: string[];
  onChange: (value: RuntimeSettingValue | null) => void;
}) {
  const disabled = reasons.length > 0;
  const meta = META[item.key] ?? {
    label: item.key,
    what: "",
    impact: "now" as Impact,
  };
  const [text, setText] = useState(
    value === null || value === undefined
      ? ""
      : String(
          meta.percent && typeof value === "number"
            ? Math.round(value * 100)
            : value,
        ),
  );
  const resetValue = item.default;
  const shown = value === null ? resetValue : value;
  useEffect(() => {
    setText(
      shown === undefined
        ? ""
        : String(
            meta.percent && typeof shown === "number"
              ? Math.round(shown * 100)
              : shown,
          ),
    );
  }, [shown]);
  const reset = value === null;
  const tag = IMPACT_TAGS[meta.impact];

  function commitNumber(raw: string) {
    setText(raw);
    if (raw.trim() === "") return;
    const number = Number(raw);
    if (Number.isNaN(number)) return;
    onChange(
      meta.percent
        ? Math.round(number) / 100
        : item.type === "int"
          ? Math.round(number)
          : number,
    );
  }

  const range =
    item.min !== undefined && item.max !== undefined
      ? meta.percent
        ? `${Math.round(item.min * 100)}%–${Math.round(item.max * 100)}%`
        : `${item.min}–${item.max}${meta.unit ? ` ${meta.unit}` : ""}`
      : null;
  const outOfRange =
    item.type !== "bool" &&
    item.type !== "choice" &&
    typeof shown === "number" &&
    item.min !== undefined &&
    item.max !== undefined &&
    (shown < item.min || shown > item.max);

  return (
    <div className={`sys-item ${disabled ? "is-disabled" : ""}`}>
      <div className="sys-item-main">
        <div className="sys-item-title">
          <strong>{meta.label}</strong>
          <Tag size="sm" plain outline tone={tag.tone}>
            {tag.label}
          </Tag>
        </div>
        <p className="sys-what">{meta.what}</p>
        {(meta.why || meta.effect || meta.when) && (
          <dl className="sys-notes">
            {meta.why && (
              <div>
                <dt>为什么是默认值</dt>
                <dd>
                  默认 {formatValue(item, item.default)}。{meta.why}
                </dd>
              </div>
            )}
            {meta.effect && (
              <div>
                <dt>改了会怎样</dt>
                <dd>{meta.effect}</dd>
              </div>
            )}
            {meta.when && (
              <div>
                <dt>什么时候生效</dt>
                <dd>{meta.when}</dd>
              </div>
            )}
          </dl>
        )}
        {disabled && (
          <ul className="sys-disabled-note">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="sys-item-control">
        {dirty && (
          <span className="sys-source is-dirty">
            {reset
              ? "未保存 · 将恢复为默认值"
              : `未保存 · 原来是 ${formatValue(item, item.value)}`}
          </span>
        )}
        {item.type === "bool" ? (
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(shown)}
            aria-label={meta.label}
            disabled={disabled}
            className={`sys-switch ${shown ? "is-on" : ""}`}
            onClick={() => onChange(!shown)}
          >
            <span />
          </button>
        ) : item.type === "choice" ? (
          <select
            value={String(shown)}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
          >
            {(item.choices ?? [])
              .concat(
                item.choices?.includes(String(shown)) ? [] : [String(shown)],
              )
              .map((choice) => (
                <option key={choice} value={choice}>
                  {choiceLabel(choice)}
                </option>
              ))}
          </select>
        ) : (
          <label className="sys-number">
            <input
              type="number"
              value={text}
              disabled={disabled}
              step={meta.percent ? 5 : (meta.step ?? 1)}
              min={meta.percent ? (item.min ?? 0) * 100 : item.min}
              max={meta.percent ? (item.max ?? 1) * 100 : item.max}
              onChange={(event) => commitNumber(event.target.value)}
              aria-label={meta.label}
            />
            <span>{meta.percent ? "%" : (meta.unit ?? "")}</span>
          </label>
        )}
        {range && (
          <span className={`sys-range ${outOfRange ? "is-error" : ""}`}>
            {outOfRange ? "超出范围：" : "范围 "}
            {range}
          </span>
        )}
        {item.source === "settings" && !reset && (
          <button
            type="button"
            className="sys-reset"
            onClick={() => onChange(null)}
          >
            恢复默认（{formatValue(item, resetValue)}）
          </button>
        )}
      </div>
    </div>
  );
}
