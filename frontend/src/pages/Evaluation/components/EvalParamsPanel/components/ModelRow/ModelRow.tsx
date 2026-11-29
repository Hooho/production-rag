import type {
  EvalParamOptions,
  EvalParams,
} from "../../../../../../types/api/evalRunConfig";
import { ParamRow } from "../ParamRow/ParamRow";

export function ModelRow({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  options: EvalParamOptions;
  value: EvalParams["llm"];
  onChange: (next: EvalParams["llm"] | undefined) => void;
}) {
  const current = options.llm.current;
  const profiles = options.llm.profiles;
  const pick = (provider: string) => ({
    provider,
    model: profiles.find((item) => item.provider === provider)?.model,
  });
  return (
    <ParamRow
      label={label}
      fillable
      hint={hint}
      systemText={`${current.provider} · ${current.model}`}
      custom={value !== undefined}
      onFollow={() => onChange(undefined)}
    >
      <select
        className="input-sm"
        value={value?.provider ?? current.provider}
        onChange={(event) =>
          onChange(
            event.target.value === current.provider
              ? undefined
              : pick(event.target.value),
          )
        }
      >
        {profiles.map((item) => (
          <option key={item.provider} value={item.provider}>
            {item.provider}
            {item.provider === current.provider ? "（系统）" : ""}
          </option>
        ))}
      </select>
      <input
        className="input-sm"
        type="text"
        value={value?.model ?? current.model}
        placeholder="模型名"
        aria-label={`${label}名称`}
        onChange={(event) =>
          onChange(
            event.target.value === current.model &&
              (value?.provider ?? current.provider) === current.provider
              ? undefined
              : {
                  provider: value?.provider ?? current.provider,
                  model: event.target.value,
                },
          )
        }
      />
    </ParamRow>
  );
}
