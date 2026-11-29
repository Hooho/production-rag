import { useState, type ReactNode } from "react";
import type {
  EvalParamGroup,
  EvalParamOptions,
  EvalParams,
} from "../../../../types/api/evalRunConfig";
import type { RuntimeSettingValue } from "../../../../types/api/runtimeSettings";
import { settingLabel } from "../../../../utils/runtimeSettings/settingMetadata";
import { useAnchoredBubble } from "../../../../hooks/useAnchoredBubble";
import { formatValue } from "../../utils/evaluationParams";
import { SettingRow } from "./components/SettingRow/SettingRow";
import { PromptRow } from "./components/PromptRow/PromptRow";
import { ModelRow } from "./components/ModelRow/ModelRow";
import "./EvalParams.css";

// 发起评测页的「参数配置」：模型、运行参数、提示词版本，每项默认跟随系统设置，改成自定义后只对这一次评测生效
// （后端见 app/evaluation/params.py）。分三组，跟着勾选的运行模式显示；每组默认收起，标题行写着改了哪几项。

type SettingItem = EvalParamOptions["settings"][number];
type PromptItem = EvalParamOptions["prompts"][number];
type ParamGroup = EvalParamOptions["groups"][number];

export default function EvalParamsPanel({
  options,
  value,
  onChange,
  groups,
  showJudge,
  methods,
}: {
  options: EvalParamOptions | null;
  value: EvalParams;
  onChange: (next: EvalParams) => void;
  groups: EvalParamGroup[];
  showJudge: boolean;
  methods?: string[];
}) {
  const [openGroup, setOpenGroup] = useState<EvalParamGroup | null>(null);
  const visible =
    options?.groups.filter((group) => groups.includes(group.key)) ?? [];
  const open = visible.find((group) => group.key === openGroup);
  // 点开的参数组在标题按钮旁边弹一个气泡，不再把下面的表单撑开。
  const { anchor, bubble, place, style } = useAnchoredBubble(
    open !== undefined,
    (next) => {
      if (!next) setOpenGroup(null);
    },
  );
  if (!options) {
    return <span className="ev-muted-note">正在读取参数…</span>;
  }
  const setSetting = (key: string, next: RuntimeSettingValue | undefined) => {
    const settings = { ...(value.settings ?? {}) };
    if (next === undefined) delete settings[key];
    else settings[key] = next;
    onChange({ ...value, settings });
  };
  const setPrompt = (id: string, next: number | undefined) => {
    const prompts = { ...(value.prompts ?? {}) };
    if (next === undefined) delete prompts[id];
    else prompts[id] = next;
    onChange({ ...value, prompts });
  };
  const setModel = (
    key: "llm" | "judge",
    next: EvalParams["llm"] | undefined,
  ) => {
    const result = { ...value };
    if (next === undefined) delete result[key];
    else result[key] = next;
    onChange(result);
  };

  // 一组里有哪些参数：模型（只在公共参数组里）、运行参数、提示词版本。
  const groupItems = (group: ParamGroup) => {
    const effective = (key: string) =>
      value.settings?.[key] ??
      options.settings.find((item) => item.key === key)?.value;
    const mode = effective(
      group.key === "agent"
        ? "agent_source_selection_mode"
        : "source_selection_mode",
    );
    const settings = options.settings
      .filter((item) => {
        if (item.eval !== group.key) return false;
        if (
          item.key === "return_limit" ||
          item.key === "rerank_excellent_score" ||
          item.key === "agent_return_limit" ||
          item.key === "agent_excellent_score"
        )
          return mode !== "tokens";
        if (
          item.key === "source_token_budget" ||
          item.key === "agent_source_token_budget"
        )
          return mode === "tokens";
        if (item.key === "source_graph_budget_ratio")
          return (
            mode === "tokens" &&
            (methods
              ? methods.includes("graph")
              : effective("graph_retrieval") === true)
          );
        return true;
      })
      .sort((a, b) => {
        const order = [
          "agent_source_selection_mode",
          "agent_return_limit",
          "agent_source_token_budget",
          "source_selection_mode",
          "return_limit",
          "source_token_budget",
          "source_graph_budget_ratio",
        ];
        const ai = order.indexOf(a.key),
          bi = order.indexOf(b.key);
        if (ai < 0 && bi < 0) return 0;
        if (ai < 0) return 1;
        if (bi < 0) return -1;
        return ai - bi;
      });
    const prompts = options.prompts.filter((item) => item.eval === group.key);
    const models: ("llm" | "judge")[] =
      group.key === "common"
        ? options.llm.enabled
          ? showJudge
            ? ["llm", "judge"]
            : ["llm"]
          : []
        : [];
    return { models, settings, prompts };
  };
  // 标题行上写清这组改了哪几项，不打开气泡也能看出来。
  const changedOf = (
    models: ("llm" | "judge")[],
    settings: SettingItem[],
    prompts: PromptItem[],
  ) => [
    ...models
      .filter((key) => value[key])
      .map(
        (key) =>
          `${key === "llm" ? "大模型" : "评审模型"} ${value[key]?.model ?? value[key]?.provider}`,
      ),
    ...settings
      .filter((item) => value.settings?.[item.key] !== undefined)
      .map(
        (item) =>
          `${settingLabel(item.key)} ${formatValue(value.settings![item.key])}`,
      ),
    ...prompts
      .filter((item) => value.prompts?.[item.id] !== undefined)
      .map(
        (item) =>
          `${item.label} ${value.prompts![item.id] ? `v${value.prompts![item.id]}` : "内置"}`,
      ),
  ];
  const openItems = open ? groupItems(open) : null;

  return (
    <>
      <div className="evp-groups">
        {visible.map((group) => {
          const { models, settings, prompts } = groupItems(group);
          const changed = changedOf(models, settings, prompts);
          const expanded = openGroup === group.key;
          return (
            <section
              key={group.key}
              className={`evp-group ${changed.length ? "is-changed" : ""}`}
            >
              <button
                type="button"
                className="evp-head"
                aria-expanded={expanded}
                aria-haspopup="dialog"
                ref={
                  expanded
                    ? (node: HTMLButtonElement | null) => {
                        anchor.current = node;
                      }
                    : undefined
                }
                onClick={() => setOpenGroup(expanded ? null : group.key)}
              >
                <span className="evp-caret" aria-hidden="true">
                  {expanded ? "▾" : "▸"}
                </span>
                <span className="evp-title">{group.label}</span>
                <span className="evp-summary">
                  {changed.length
                    ? `已自定义 ${changed.length} 项：${changed.join("、")}`
                    : "全部跟随系统"}
                </span>
              </button>
            </section>
          );
        })}
      </div>
      {open && openItems && (
        <div
          ref={bubble}
          popover="manual"
          role="dialog"
          aria-modal="false"
          aria-label={open.label}
          className={`anchored-popover evp-popover is-${place?.side ?? "top"}`}
          onClick={(event) => event.stopPropagation()}
          style={style}
        >
          <div className="evp-popover-head">
            <strong>{open.label}</strong>
            <button
              type="button"
              className="link-button button-sm"
              onClick={() => onChange({})}
            >
              全部恢复系统
            </button>
            <button
              type="button"
              className="link-button button-sm"
              onClick={() => setOpenGroup(null)}
            >
              关闭
            </button>
          </div>
          <div className="evp-popover-body">
            {openItems.models.map((key) => (
              <ModelRow
                key={key}
                label={key === "llm" ? "大模型" : "评审模型"}
                hint={
                  key === "llm"
                    ? "改写、充分性判断、Agent 和回答都用它。"
                    : "生成评测给答案打分；不选就和回答用同一个模型。"
                }
                options={options}
                value={value[key]}
                onChange={(next) => setModel(key, next)}
              />
            ))}
            {openItems.settings.map((item) => (
              <SettingRow
                key={item.key}
                item={item}
                value={value.settings?.[item.key]}
                onChange={(next) => setSetting(item.key, next)}
              />
            ))}
            {openItems.prompts.map((item) => (
              <PromptRow
                key={item.id}
                item={item}
                value={value.prompts?.[item.id]}
                onChange={(next) => setPrompt(item.id, next)}
              />
            ))}
          </div>
          <span
            className="anchored-popover-arrow"
            style={{ left: place?.arrow ?? 0 }}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
