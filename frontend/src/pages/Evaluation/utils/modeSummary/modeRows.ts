import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type {
  EvalConfig,
  EvalParams,
} from "../../../../types/api/evalRunConfig";
import { summarizeModeCounts } from "./summarizeModeCounts";
import { resultRows } from "./resultRows";
import { processRows } from "./processRows";
import { configRows } from "./configRows";
import type { ModeCell, ModeRow } from "../../types/modeSummary";

function graphOn(config?: EvalConfig): boolean | undefined {
  if (config?.version === 2) return Boolean(config.methods?.includes("graph"));
  const flag = (config?.settings as Record<string, unknown> | undefined)
    ?.graph_retrieval;
  return typeof flag === "boolean" ? flag : undefined;
}

// 父子扩展开没开：固定流程看 parent_context，Agent 有自己的一套 agent_parent_context。
function parentOn(
  config: EvalConfig | undefined,
  mode: "fixed" | "agent",
): boolean | undefined {
  const settings = (config?.settings ?? {}) as Record<string, unknown>;
  if (mode === "agent") {
    const agent = config?.agent?.parent_context;
    if (typeof agent === "boolean") return agent;
    const value = settings.agent_parent_context;
    return typeof value === "boolean" ? value : undefined;
  }
  const value = settings.parent_context;
  return typeof value === "boolean" ? value : undefined;
}

// 这一行在这组配置下有没有意义：返回没有意义的原因（undefined = 有意义，照常显示）。
// 没开图检索就没有关系命中，没开父子扩展就没有扩展命中，固定流程没有轮次和输入 token。
function notApplicable(
  label: string,
  mode: "fixed" | "agent",
  facts: {
    graph?: boolean;
    parent?: boolean;
    rerankOff: boolean;
    excellentOff: boolean;
    sufficiencyOff: boolean;
  },
): string | undefined {
  const parentOff =
    mode === "agent" ? "这组配置没开 Agent 父子扩展" : "这组配置没开父子扩展";
  switch (label) {
    case "关系命中":
      if (mode === "agent") return "Agent 模式不统计关系命中，只有固定流程有";
      if (facts.graph === false) return "这组配置没开图检索，没有关系可命中";
      return undefined;
    case "扩展命中":
      return facts.parent === false ? `${parentOff}，没有扩展命中` : undefined;
    case "轮数":
      return mode === "fixed" ? "固定流程没有轮次，只有 Agent 有" : undefined;
    case "输入 token":
      return mode === "fixed"
        ? "固定流程没记录输入 token，只有 Agent 有"
        : undefined;
    case "重排模型":
    case "重排候选":
    case "重排阈值":
      return facts.rerankOff ? "重排未启用" : undefined;
    case "优秀阈值":
      return facts.excellentOff ? "优秀阈值未启用" : undefined;
    case "父块扩展":
      return facts.parent === false ? parentOff : undefined;
    case "充分性判断模型":
      return facts.sufficiencyOff ? "这组配置没启用充分性判断" : undefined;
    default:
      return undefined;
  }
}

export function modeRows(
  questions: EvalQuestion[],
  config: EvalConfig | undefined,
  hasFixed: boolean,
  hasAgent: boolean,
  params?: EvalParams,
): ModeRow[] {
  const pick = (
    fixedCell: ModeCell | undefined,
    agentCell: ModeCell | undefined,
  ) => ({
    fixed: hasFixed ? fixedCell : undefined,
    agent: hasAgent ? agentCell : undefined,
  });
  const counts = summarizeModeCounts(questions, hasFixed, hasAgent);
  const configuration = configRows(config, params, pick);
  const { settings, flow, agentConfig, rerankOff } = configuration;
  const rows = [
    ...resultRows(questions, counts, hasFixed, hasAgent, pick),
    ...processRows(questions, counts, hasAgent, pick),
    ...configuration.rows,
  ];
  // 这组配置没开的能力，这一行没有意义：数字换成「—」，整行变灰，鼠标停上去说原因。
  // 优秀阈值：1（或没记）表示不启用；重排没开时相关几项都不适用。
  const excellentOff = (side: "fixed" | "agent") => {
    if (rerankOff) return true;
    const value =
      side === "fixed"
        ? (settings.rerank_excellent_score as number | undefined)
        : (agentConfig?.excellent_score ??
          (settings.agent_excellent_score as number | undefined));
    return value === undefined || value >= 1;
  };
  for (const row of rows) {
    for (const side of ["fixed", "agent"] as const) {
      const cell = row[side];
      if (!cell) continue;
      const reason = notApplicable(row.label, side, {
        graph: graphOn(config),
        parent: parentOn(config, side),
        rerankOff,
        excellentOff: excellentOff(side),
        sufficiencyOff: Boolean(flow && !flow.sufficiency),
      });
      if (reason) row[side] = { ...cell, value: "—", disabled: true, reason };
    }
  }
  return rows;
}
