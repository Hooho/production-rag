import type { EvalParamOptions } from "../../../../../../types/api/evalRunConfig";
import type { RuntimeSettingValue } from "../../../../../../types/api/runtimeSettings";
import { settingLabel } from "../../../../../../utils/runtimeSettings/settingMetadata";
import { formatValue } from "../../../../utils/evaluationParams";
import { SettingInput } from "../SettingInput/SettingInput";
import { ParamRow } from "../ParamRow/ParamRow";

export function SettingRow({
  item,
  value,
  onChange,
}: {
  item: EvalParamOptions["settings"][number];
  value: RuntimeSettingValue | undefined;
  onChange: (next: RuntimeSettingValue | undefined) => void;
}) {
  const custom = value !== undefined;
  return (
    <ParamRow
      fillable={item.type === "int" || item.type === "float"}
      label={settingLabel(item.key)}
      systemText={formatValue(item.value)}
      custom={custom}
      onFollow={() => onChange(undefined)}
    >
      <SettingInput
        item={item}
        value={value ?? item.value}
        onChange={(next) => onChange(next === item.value ? undefined : next)}
      />
    </ParamRow>
  );
}
