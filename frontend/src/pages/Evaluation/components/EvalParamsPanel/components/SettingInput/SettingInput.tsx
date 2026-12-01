import type {
  RuntimeSettingItem,
  RuntimeSettingValue,
} from "../../../../../../types/api/runtimeSettings";
import { settingLabel } from "../../../../../../utils/runtimeSettings/settingMetadata";

export function SettingInput({
  item,
  value,
  onChange,
}: {
  item: RuntimeSettingItem;
  value: RuntimeSettingValue;
  onChange: (next: RuntimeSettingValue) => void;
}) {
  if (item.type === "bool" || item.type === "choice") {
    const choices: RuntimeSettingValue[] =
      item.type === "bool" ? [true, false] : (item.choices ?? []);
    return (
      <div
        className="evp-radio-options"
        role="radiogroup"
        aria-label={settingLabel(item.key)}
      >
        {choices.map((choice) => (
          <label key={String(choice)}>
            <input
              type="radio"
              checked={value === choice}
              onChange={() => onChange(choice)}
            />
            <span>
              {typeof choice === "boolean"
                ? choice
                  ? "开"
                  : "关"
                : choice === "tokens"
                  ? "按 token 预算"
                  : choice === "count"
                    ? "按段数"
                    : String(choice)}
            </span>
            {choice === item.value && (
              <small className="evp-system-mark">系统</small>
            )}
          </label>
        ))}
      </div>
    );
  }
  return (
    <>
      <input
        className="input-sm"
        type="number"
        min={item.min}
        max={item.max}
        step={item.type === "int" ? 1 : 0.05}
        value={String(value)}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (event.target.value !== "" && Number.isFinite(next))
            onChange(item.type === "int" ? Math.round(next) : next);
        }}
      />
      {item.min !== undefined && item.max !== undefined && (
        <small>
          范围 {item.min}–{item.max}
        </small>
      )}
    </>
  );
}
