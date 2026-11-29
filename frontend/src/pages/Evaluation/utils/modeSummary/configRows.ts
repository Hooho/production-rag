import type {
  EvalConfig,
  EvalParams,
} from "../../../../types/api/evalRunConfig";
import type { ModeCell, ModeRow, PickModes } from "../../types/modeSummary";

export function configRows(
  config: EvalConfig | undefined,
  params: EvalParams | undefined,
  pick: PickModes,
) {
  const rows: ModeRow[] = [];
  const flow = config?.flow;
  const agentConfig = config?.agent;
  const fixedModel =
    config?.model_mode === "demo"
      ? "演示模式（未调用大模型）"
      : flow?.model || "未记录";
  const agentModel =
    config?.model_mode === "demo"
      ? "演示模式（未调用大模型）"
      : agentConfig?.model || "未记录";
  const localIntent = config?.settings?.intent_local;
  const models: { label: string; fixed?: ModeCell; agent?: ModeCell }[] = [
    {
      label: "聊天大模型",
      fixed: { value: fixedModel },
      agent: { value: agentModel },
    },
    {
      label: "充分性判断模型",
      fixed: {
        value: flow ? (flow.sufficiency ? fixedModel : "未启用") : "未记录",
      },
    },
    {
      label: "问题改写模型",
      fixed: { value: fixedModel },
    },
    {
      label: "意图识别模型",
      fixed:
        localIntent === true
          ? {
              value: "TF-IDF + 逻辑回归（本地）",
              note: `未接受时由大模型处理：${fixedModel}`,
            }
          : {
              value: fixedModel,
              note:
                localIntent === undefined
                  ? "历史记录未保存本地分类模型开关"
                  : "规则未命中时由大模型识别",
            },
    },
    {
      label: "向量模型",
      fixed: { value: config?.embedding_model || "未记录" },
      agent: { value: config?.embedding_model || "未记录" },
    },
    {
      label: "重排模型",
      fixed: {
        value:
          config?.settings?.rerank_enabled === false ||
          config?.rerank_mode === "off"
            ? "未启用"
            : config?.rerank_model || "未记录",
      },
      agent: {
        value:
          config?.settings?.rerank_enabled === false ||
          config?.rerank_mode === "off"
            ? "未启用"
            : config?.rerank_model || "未记录",
      },
    },
  ];
  // 检索参数：两边共用同一个检索入口，阈值、返回上限、父块扩展各用各的设置（Agent 是 agent_ 开头的那几项）。
  // 旧记录没有单独记 Agent 的这几项，当时和固定流程共用一套。
  const settings = (config?.settings ?? {}) as Record<
    string,
    number | boolean | undefined
  >;
  const rerankOff =
    settings.rerank_enabled === false || config?.rerank_mode === "off";
  const fallback = settings.rerank_fallback_min_score;
  const shared = "旧记录：当时和固定流程共用";
  const thresholdCell = (
    value: number | boolean | undefined,
    legacy: boolean,
  ): ModeCell =>
    rerankOff
      ? { value: "不过滤", note: "重排未启用" }
      : {
          value: value === undefined ? "未记录" : String(value),
          note:
            [
              fallback !== undefined
                ? `都没过时，最高一条高于 ${fallback} 仍返回，标为相关性低`
                : "",
              legacy ? shared : "",
            ]
              .filter(Boolean)
              .join("；") || undefined,
        };
  const parentCell = (
    value: number | boolean | undefined,
    legacy: boolean,
    extra?: string,
  ): ModeCell => ({
    value: value === undefined ? "未记录" : value ? "开" : "关",
    note:
      [
        value
          ? `同一节内前后各 ${settings.parent_radius ?? "?"} 段，最多 ${settings.parent_max_chars ?? "?"} 字`
          : "",
        extra ?? "",
        legacy ? shared : "",
      ]
        .filter(Boolean)
        .join("；") || undefined,
  });
  // 优秀阈值：不低于它的全部返回，不受返回上限限制；1 表示不启用，旧记录没有这一项也是不启用。
  const excellentCell = (
    value: number | boolean | undefined,
    extra?: string,
  ): ModeCell =>
    rerankOff || value === undefined || Number(value) >= 1
      ? { value: "不启用" }
      : {
          value: String(value),
          note: ["高于它的全部返回，不受返回上限限制", extra ?? ""]
            .filter(Boolean)
            .join("；"),
        };
  const candidates = settings.rerank_candidates ?? config?.pool_size;
  const agentLegacy = agentConfig?.rerank_min_score === undefined;
  models.push(
    {
      label: "重排候选",
      fixed: {
        value: candidates === undefined ? "未记录" : `${candidates} 条`,
      },
      agent: {
        value: candidates === undefined ? "未记录" : `${candidates} 条`,
      },
    },
    {
      label: "重排阈值",
      fixed: thresholdCell(
        settings.rerank_min_score ?? config?.min_score ?? undefined,
        false,
      ),
      agent: thresholdCell(
        agentConfig?.rerank_min_score ?? settings.rerank_min_score,
        agentLegacy,
      ),
    },
    {
      label: "返回上限",
      fixed: {
        value: `${settings.return_limit ?? config?.return_limit ?? "未记录"} 条`,
      },
      agent: {
        value: `${agentConfig?.return_limit ?? settings.return_limit ?? "未记录"} 条`,
        note: [
          "每次检索由 Agent 自己定要几条，不超过这个数",
          agentLegacy ? shared : "",
        ]
          .filter(Boolean)
          .join("；"),
      },
    },
    {
      label: "优秀阈值",
      fixed: excellentCell(settings.rerank_excellent_score),
      agent: excellentCell(
        agentConfig?.excellent_score ?? settings.agent_excellent_score,
        "也不受 Agent 自己要的条数限制",
      ),
    },
    {
      label: "父块扩展",
      fixed: parentCell(settings.parent_context, false),
      agent: parentCell(
        agentConfig?.parent_context ?? settings.parent_context,
        agentLegacy,
        "也可以用 read_context 自己读上下文",
      ),
    },
  );
  if (agentConfig) {
    models.push(
      {
        label: "工具调用预算",
        agent: { value: `${agentConfig.tool_budget} 次` },
      },
      { label: "执行超时", agent: { value: `${agentConfig.timeout} 秒` } },
      {
        label: "提示词版本",
        agent: { value: agentConfig.prompt_version || "未记录" },
      },
    );
  }
  // 这次评测单独指定过的项标上「自定义」：每行两边各看哪几个参数（params 的结构见 app/evaluation/params.py）。
  const changed = new Set(Object.keys(params?.settings ?? {}));
  if (params?.llm) changed.add("llm");
  for (const id of Object.keys(params?.prompts ?? {}))
    changed.add(`prompt:${id}`);
  const CUSTOM_KEYS: Record<string, [string[], string[]]> = {
    聊天大模型: [["llm", "prompt:answer"], ["llm"]],
    充分性判断模型: [["llm", "prompt:sufficiency"], []],
    问题改写模型: [["llm", "prompt:intent"], []],
    重排候选: [["rerank_candidates"], ["rerank_candidates"]],
    重排阈值: [
      ["rerank_min_score", "rerank_fallback_min_score"],
      ["agent_rerank_min_score", "rerank_fallback_min_score"],
    ],
    返回上限: [["return_limit"], ["agent_return_limit"]],
    优秀阈值: [["rerank_excellent_score"], ["agent_excellent_score"]],
    父块扩展: [
      ["parent_context", "parent_radius", "parent_max_chars"],
      ["agent_parent_context", "parent_radius", "parent_max_chars"],
    ],
    工具调用预算: [[], ["agent_tool_budget"]],
    执行超时: [[], ["agent_timeout"]],
    提示词版本: [[], ["prompt:agent"]],
  };
  const mark = (cell: ModeCell | undefined, keys: string[] | undefined) =>
    cell && keys?.some((key) => changed.has(key))
      ? { ...cell, custom: true }
      : cell;
  for (const model of models) {
    const [fixedKeys, agentKeys] = CUSTOM_KEYS[model.label] ?? [[], []];
    rows.push({
      group: "config",
      label: model.label,
      ...pick(mark(model.fixed, fixedKeys), mark(model.agent, agentKeys)),
    });
  }
  return { rows, settings, flow, agentConfig, rerankOff };
}
