import { empty } from "../../evalLauncherConfig";
import { paramsSummary } from "../../../../utils/evaluationParams";
import { ConfirmPopover } from "../../../../../../components/ConfirmPopover/ConfirmPopover";
import type { LoadedEvalLauncher } from "../../useUnifiedEvalLauncher";

export function EvalConfigurationQueue({
  model,
}: {
  model: LoadedEvalLauncher;
}) {
  const {
    configs,
    editing,
    dragging,
    busy,
    reorder,
    setDragging,
    dirty,
    setEditing,
    setDraft,
    setConfigs,
  } = model;
  return (
    <aside className="unified-eval-configs">
      <strong>本次运行配置（{configs.length}/4）</strong>
      {!configs.length && <p>先加入第一份配置，再添加其他方案进行对比。</p>}
      {configs.map((config, index) => (
        <article
          key={index}
          className={`${editing === index ? "is-current" : ""}${dragging === index ? " is-dragging" : ""}`}
          onDragOver={(event) => {
            if (dragging !== null) {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            if (dragging !== null) reorder(dragging, index);
            setDragging(null);
          }}
        >
          <button
            type="button"
            className="link-button button-sm unified-eval-drag-handle"
            draggable={!busy}
            disabled={busy}
            aria-label={`拖动调整${config.label}的顺序，也可按上下方向键移动`}
            title="拖动排序；第一项为比较基准"
            onDragStart={(event) => {
              setDragging(index);
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(index));
            }}
            onDragEnd={() => setDragging(null)}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                reorder(index, index + (event.key === "ArrowUp" ? -1 : 1));
              }
            }}
          >
            ⠿
          </button>
          <strong>
            {config.label}
            {index === 0 ? " · 比较基准" : ""}
          </strong>
          <p>
            {config.kind === "retrieval" ? "检索评测" : "生成评测"} ·{" "}
            {config.mode === "fixed" ? "固定流程" : "Agent"} ·{" "}
            {config.methods
              .map(
                (m) => ({ dense: "向量", keyword: "关键词", graph: "图" })[m],
              )
              .join("＋")}
          </p>
          <small>
            {paramsSummary(config.params, config.methods).join("；") ||
              "参数跟随开始时的系统设置"}
          </small>
          <div>
            <ConfirmPopover
              when={dirty}
              message="当前未保存的配置修改将丢失。"
              confirmText="切换配置"
              onConfirm={() => {
                setEditing(index);
                setDraft(structuredClone(config));
              }}
            >
              <button type="button" className="secondary-button button-sm">
                编辑
              </button>
            </ConfirmPopover>
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={configs.length >= 4}
              onClick={() => {
                const next = {
                  ...structuredClone(config),
                  label: `配置 ${"ABCD"[configs.length]}`,
                };
                setConfigs([...configs, next]);
              }}
            >
              复制
            </button>
            <ConfirmPopover
              message="移除此配置后，本次列表中的配置内容将丢失。"
              confirmText="移除配置"
              onConfirm={() => {
                const next = configs.filter((_, i) => i !== index);
                setConfigs(next);
                setEditing(0);
                setDraft(next[0] ? structuredClone(next[0]) : empty(0));
              }}
            >
              <button type="button" className="delete-button button-sm">
                移除
              </button>
            </ConfirmPopover>
          </div>
        </article>
      ))}
      <ConfirmPopover
        when={dirty}
        message="当前未保存的配置修改将丢失。"
        confirmText="添加配置"
        onConfirm={() => {
          setEditing(configs.length);
          setDraft(empty(configs.length));
        }}
      >
        <button
          type="button"
          className="secondary-button"
          disabled={configs.length >= 4}
        >
          添加配置
        </button>
      </ConfirmPopover>
    </aside>
  );
}
