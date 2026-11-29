import EvalParamsPanel from "../../../EvalParamsPanel/EvalParamsPanel";
import { ConfirmPopover } from "../../../../../../components/ConfirmPopover/ConfirmPopover";
import type { LoadedEvalLauncher } from "../../useUnifiedEvalLauncher";

export function EvalConfigurationEditor({
  model,
}: {
  model: LoadedEvalLauncher;
}) {
  const {
    data,
    draft,
    setDraft,
    sharedDisabled,
    source,
    setSource,
    suiteIds,
    setSuiteIds,
    corpusIds,
    setCorpusIds,
    dirty,
    editing,
    configs,
    templateBusy,
    persistTemplate,
    templateId,
    templateBaseline,
    save,
  } = model;
  return (
    <div className="unified-eval-editor">
      <label className="unified-eval-row">
        <span>配置名称</span>
        <input
          maxLength={40}
          value={draft.label}
          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
        />
      </label>
      <div className="unified-eval-row">
        <span>评测类型</span>
        <div className="unified-eval-options">
          {(
            [
              ["retrieval", "检索评测"],
              ["generation", "生成评测"],
            ] as const
          ).map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="unified-kind"
                checked={draft.kind === value}
                onChange={() =>
                  setDraft({
                    ...draft,
                    kind: value,
                    mode: value === "generation" ? "fixed" : draft.mode,
                  })
                }
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="unified-eval-row">
        <span>运行模式</span>
        <div className="unified-eval-options">
          {(
            [
              ["fixed", "固定流程"],
              ["agent", "Agent"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              title={
                value === "agent" && draft.kind === "generation"
                  ? "生成评测暂不支持 Agent"
                  : undefined
              }
            >
              <input
                type="radio"
                name="unified-mode"
                disabled={value === "agent" && draft.kind === "generation"}
                checked={draft.mode === value}
                onChange={() => setDraft({ ...draft, mode: value })}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="unified-eval-row">
        <span>检索方式</span>
        <div className="unified-eval-options">
          {(
            [
              ["dense", "向量检索"],
              ["keyword", "关键词检索"],
              ["graph", "图检索"],
            ] as const
          ).map(([value, label]) => (
            <label key={value}>
              <input
                type="checkbox"
                checked={draft.methods.includes(value)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    methods: e.target.checked
                      ? [...draft.methods, value]
                      : draft.methods.filter((item) => item !== value),
                  })
                }
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="unified-eval-row">
        <span>题目来源</span>
        <div>
          <select
            disabled={sharedDisabled}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="dev">开发集</option>
            <option value="holdout">留出集</option>
            <option value="all">全部已审核题目</option>
            <option value="suite">自建题集（原专项）</option>
          </select>
          {sharedDisabled && <small>沿用第一组题目和语料</small>}
        </div>
      </div>
      {source === "suite" && (
        <div className="unified-eval-row">
          <span>选择题集</span>
          <div className="unified-eval-options">
            {data.suites.items.map((item) => (
              <label key={item.id}>
                <input
                  type="checkbox"
                  disabled={sharedDisabled}
                  checked={suiteIds.includes(item.id)}
                  onChange={(e) =>
                    setSuiteIds(
                      e.target.checked
                        ? [...suiteIds, item.id]
                        : suiteIds.filter((id) => id !== item.id),
                    )
                  }
                />
                {item.name}（{item.item_count}题）
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="unified-eval-row">
        <span>评测语料</span>
        <div className="unified-eval-options">
          {data.corpus.items
            .filter((item) => !item.missing)
            .map((item) => (
              <label key={item.id}>
                <input
                  type="checkbox"
                  disabled={sharedDisabled}
                  checked={corpusIds.includes(item.id)}
                  onChange={(e) =>
                    setCorpusIds(
                      e.target.checked
                        ? [...corpusIds, item.id]
                        : corpusIds.filter((id) => id !== item.id),
                    )
                  }
                />
                {item.title}{" "}
                {draft.methods.includes("graph") && (
                  <small>{item.graph_ready ? "图谱可用" : "未建图"}</small>
                )}
              </label>
            ))}
        </div>
      </div>
      <div className="unified-eval-row">
        <span>参数配置</span>
        <EvalParamsPanel
          methods={draft.methods}
          options={data.params}
          value={draft.params}
          onChange={(params) => setDraft({ ...draft, params })}
          groups={["common", draft.mode]}
          showJudge={draft.kind === "generation"}
        />
      </div>
      <footer>
        <span>
          {dirty
            ? "当前修改尚未加入本次运行"
            : editing >= configs.length
              ? "新配置还没保存"
              : "已加入本次运行"}
        </span>
        <div className="unified-eval-options">
          <button
            type="button"
            className={`secondary-button${templateBusy === "save" ? " is-loading" : ""}`}
            disabled={templateBusy !== null}
            onClick={() => void persistTemplate(false)}
          >
            保存配置模板
          </button>
          {templateId && (
            <ConfirmPopover
              message="更新此配置模板？后续加载使用新配置，历史评测报告保留。"
              confirmText="更新配置模板"
              onConfirm={() => persistTemplate(true)}
            >
              <button
                type="button"
                className={`secondary-button${templateBusy === "update" ? " is-loading" : ""}`}
                disabled={templateBusy !== null}
              >
                更新配置模板
              </button>
            </ConfirmPopover>
          )}
          {templateId &&
            templateBaseline !==
              JSON.stringify({ draft, source, suiteIds, corpusIds }) && (
              <small>模板有未保存修改</small>
            )}
          <button type="button" className="secondary-button" onClick={save}>
            加入本次运行
          </button>
        </div>
      </footer>
    </div>
  );
}
