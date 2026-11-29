import type {
  EvalParamGroup,
  EvalParamOptions,
  EvalParams,
} from "../../../types/api/evalRunConfig";
import type { RuntimeSettingValue } from "../../../types/api/runtimeSettings";
import { settingLabel } from "../../../utils/runtimeSettings/settingMetadata";

// 只保留要显示的组里的参数：例如没勾 Agent 时，之前改过的 Agent 参数不提交。
export function visibleParams(
  params: EvalParams,
  options: EvalParamOptions | null,
  groups: EvalParamGroup[],
  showJudge: boolean,
): EvalParams {
  if (!options) return {};
  const groupOf = (key: string) =>
    options.settings.find((item) => item.key === key)?.eval;
  const promptGroup = (id: string) =>
    options.prompts.find((item) => item.id === id)?.eval;
  const result: EvalParams = {};
  if (params.llm && groups.includes("common")) result.llm = params.llm;
  if (params.judge && showJudge) result.judge = params.judge;
  const settings = Object.fromEntries(
    Object.entries(params.settings ?? {}).filter(([key]) => {
      const group = groupOf(key);
      return group !== undefined && groups.includes(group);
    }),
  );
  if (Object.keys(settings).length) result.settings = settings;
  const prompts = Object.fromEntries(
    Object.entries(params.prompts ?? {}).filter(([id]) => {
      const group = promptGroup(id);
      return group !== undefined && groups.includes(group);
    }),
  );
  if (Object.keys(prompts).length) result.prompts = prompts;
  return result;
}

// 评测记录上「自定义参数」的一行行说明，例如「Agent 相关度阈值：0.2」。
export function paramsSummary(
  params: EvalParams | undefined,
  methods?: readonly string[],
): string[] {
  if (!params) return [];
  const lines: string[] = [];
  if (params.llm)
    lines.push(`大模型：${params.llm.model ?? params.llm.provider}`);
  if (params.judge)
    lines.push(`评审模型：${params.judge.model ?? params.judge.provider}`);
  for (const [key, value] of Object.entries(params.settings ?? {})) {
    if (
      key === "source_graph_budget_ratio" &&
      ((methods !== undefined && !methods.includes("graph")) ||
        (params.settings?.source_selection_mode !== undefined &&
          params.settings.source_selection_mode !== "tokens"))
    )
      continue;
    lines.push(`${settingLabel(key)}：${formatValue(value)}`);
  }
  for (const [id, version] of Object.entries(params.prompts ?? {}))
    lines.push(
      `${PROMPT_LABELS[id] ?? id}提示词：${version ? `v${version}` : "内置"}`,
    );
  return lines;
}

const PROMPT_LABELS: Record<string, string> = {
  intent: "改写",
  sufficiency: "充分性判断",
  answer: "回答",
  agent: "Agent ",
};

export function formatValue(value: RuntimeSettingValue) {
  if (typeof value === "boolean") return value ? "开" : "关";
  return String(value);
}
