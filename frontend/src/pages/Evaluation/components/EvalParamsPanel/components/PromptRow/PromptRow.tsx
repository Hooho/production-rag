import type { EvalParamOptions } from "../../../../../../types/api/evalRunConfig";
import { ParamRow } from "../ParamRow/ParamRow";

export function PromptRow({
  item,
  value,
  onChange,
}: {
  item: EvalParamOptions["prompts"][number];
  value: number | undefined;
  onChange: (next: number | undefined) => void;
}) {
  return (
    <ParamRow
      label={`${item.label}提示词`}
      systemText={item.active_label}
      custom={value !== undefined}
      onFollow={() => onChange(undefined)}
    >
      <select
        className="input-sm"
        value={String(value ?? item.active_version)}
        onChange={(event) =>
          onChange(
            Number(event.target.value) === item.active_version
              ? undefined
              : Number(event.target.value),
          )
        }
      >
        {item.versions.map((version) => (
          <option key={version.version} value={version.version}>
            {version.label}
            {version.version === item.active_version ? "（系统）" : ""}
            {version.note ? ` · ${version.note}` : ""}
          </option>
        ))}
      </select>
    </ParamRow>
  );
}
