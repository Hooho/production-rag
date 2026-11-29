import type { EvalRunBrief } from "../../../../types/api/evalRuns";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { formatTime, KIND_LABELS } from "../../utils/historyDisplay";

export function HistoryRunActions({
  item,
  running,
  deletingId,
  metricsExpanded,
  onEditNote,
  onRerun,
  toggleMetrics,
  onOpen,
  remove,
}: {
  item: EvalRunBrief;
  running: boolean;
  deletingId: string | null;
  metricsExpanded: boolean;
  onEditNote: () => void;
  onRerun: (id: string) => void;
  toggleMetrics: (id: string) => void;
  onOpen: (id: string) => void;
  remove: (item: EvalRunBrief) => Promise<void>;
}) {
  return (
    <div className="ev-history-actions">
      <details
        className="ev-note-options"
        onClick={(event) => event.stopPropagation()}
      >
        <summary className="ev-link">选项</summary>
        <div className="ev-note-menu">
          <button
            type="button"
            onClick={(event) => {
              event.currentTarget.closest("details")?.removeAttribute("open");
              onEditNote();
            }}
          >
            {item.note ? "编辑备注" : "添加备注"}
          </button>
          {["retrieval", "generation", "special"].includes(item.kind) && (
            <button
              type="button"
              disabled={running}
              title={
                running
                  ? "已有评测在运行，跑完再重跑"
                  : "按这条记录的题目、模式、语料和参数重新跑一次，生成一条新记录"
              }
              onClick={(event) => {
                event.currentTarget.closest("details")?.removeAttribute("open");
                onRerun(item.id);
              }}
            >
              重跑
            </button>
          )}
        </div>
      </details>
      <button
        className="ev-link ev-expand-link"
        aria-expanded={metricsExpanded}
        onClick={(event) => {
          event.stopPropagation();
          toggleMetrics(item.id);
        }}
      >
        {item.kind === "special" ? "各专项" : "指标"}{" "}
        {metricsExpanded ? "▴" : "▾"}
      </button>
      <button
        className="ev-link"
        onClick={(event) => {
          event.stopPropagation();
          onOpen(item.id);
        }}
      >
        查看
      </button>
      <ConfirmPopover
        danger
        message={`删除 ${formatTime(item.created)} 的${KIND_LABELS[item.kind]}评测记录？删除后不可恢复。`}
        confirmText="删除"
        onConfirm={() => remove(item)}
      >
        <button
          className="ev-delete-link"
          disabled={item.status === "running" || deletingId === item.id}
          title={
            item.status === "running"
              ? "评测运行中，不能删除"
              : "删除这条评测记录"
          }
        >
          {deletingId === item.id ? "删除中…" : "删除"}
        </button>
      </ConfirmPopover>
    </div>
  );
}
