import type { EvalRunBrief } from "../../../../dao/evalRuns";
import { paramsSummary } from "../EvalParamsPanel/EvalParamsPanel";
import { modesLabel } from "../../utils/evaluationModes";
import { formatScore } from "../../utils/evalMetrics";
import { scopeLabel } from "../../utils/runScope";

// 一次评测的关键配置：题目范围、召回参数、阈值和模型，结果是在什么条件下得到的一目了然。
export function RunConfig({ run }: { run: EvalRunBrief }) {
  const config = run.config;
  const items: [string, string][] = [
    [
      "题目",
      `${scopeLabel(config)}${config.dataset_size ? ` · ${config.dataset_size} 题` : ""}`,
    ],
    ["模式", modesLabel(run)],
    ...(paramsSummary(run.params).length
      ? [
          ["自定义参数", paramsSummary(run.params).join("；")] as [
            string,
            string,
          ],
        ]
      : []),
    ...(run.effective?.llm
      ? [
          [
            "大模型",
            `${run.effective.llm.provider} · ${run.effective.llm.model}`,
          ] as [string, string],
        ]
      : []),
    ...(config.corpus?.length
      ? [
          [
            "语料",
            config.corpus.map((item) => `《${item.title}》`).join("、"),
          ] as [string, string],
        ]
      : []),
    ...(config.agent
      ? [
          [
            "Agent",
            `预算 ${config.agent.tool_budget} 次 · 超时 ${config.agent.timeout} 秒 · 提示词 ${config.agent.prompt_version}${config.agent.prompt_identity ? `（${config.agent.prompt_identity.slice(0, 6)}）` : ""}`,
          ] as [string, string],
        ]
      : []),
    ["候选池", String(config.pool_size ?? "—")],
    ["返回上限", String(config.return_limit ?? "—")],
    ["RRF k", String(config.rrf_k ?? "—")],
    [
      "相关性阈值",
      config.reranked === false
        ? "未启用（没有重排）"
        : formatScore(config.min_score ?? null, 2),
    ],
    [
      "向量模型",
      `${config.embedding_mode ?? "—"} · ${config.embedding_model ?? "—"}`,
    ],
    [
      "重排模型",
      config.reranked
        ? (config.rerank_model ?? "—")
        : config.reranked === false
          ? "未启用"
          : "—",
    ],
    ["检索词", flowRewriteLabel(config)],
    ...(config.flow
      ? [
          [
            "充分性判断",
            config.flow.sufficiency
              ? "启用（和线上一样，可能补充检索或清空来源）"
              : "未启用",
          ] as [string, string],
        ]
      : []),
  ];
  return (
    <div className="diag-config ev-config">
      {items.map(([label, value]) => (
        <span key={label}>
          {label}
          <strong>{value}</strong>
        </span>
      ))}
    </div>
  );
}

// 检索词从哪来：完整检索是大模型改写（带缓存），旧记录是规则检索词（原问题，不调用模型）。
function flowRewriteLabel(config: EvalRunBrief["config"]) {
  const flow = config.flow;
  if (!flow)
    return (
      (config.query_source ?? [])
        .map((item) =>
          item === "rewrite_cache" ? "改写缓存" : "规则改写（旧口径）",
        )
        .join("、") || "—"
    );
  const parts = [`${flow.model} 改写 · 提示词 ${flow.intent_prompt}`];
  if (flow.rewrite_cached || flow.rewrite_fresh)
    parts.push(
      `缓存 ${flow.rewrite_cached} 题 · 新改写 ${flow.rewrite_fresh} 题`,
    );
  return parts.join(" · ");
}
