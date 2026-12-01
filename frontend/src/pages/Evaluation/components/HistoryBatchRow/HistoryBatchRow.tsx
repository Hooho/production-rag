import type { Dispatch, SetStateAction } from "react";
import type { EvalRunBrief } from "../../../../types/api/evalRuns";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { Tag } from "../../../../components/Tag/Tag";
import { runStatus } from "../../../../utils/tags";
import { scopeLabel } from "../../utils/runScope";
import { formatTime } from "../../utils/historyDisplay";

export function HistoryBatchRow({
  item,
  runs,
  running,
  deletingId,
  rerunningId,
  setDeletingId,
  setRerunningId,
  setPicked,
  onOpenBatch,
  onRerunBatch,
  onDelete,
  onEditNote,
}: {
  item: EvalRunBrief;
  runs: EvalRunBrief[];
  running: boolean;
  deletingId: string | null;
  rerunningId: string | null;
  setDeletingId: (id: string | null) => void;
  setRerunningId: (id: string | null) => void;
  setPicked: Dispatch<SetStateAction<string[]>>;
  onOpenBatch: (id: string) => void;
  onRerunBatch: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onEditNote: () => void;
}) {
  const batch = item.batch;
  if (!batch) return null;
  const members = runs.filter((run) => run.batch?.id === item.batch?.id);
  const done = members.filter((run) => run.status === "completed").length;
  const active = members.find(
    (run) => run.status === "running" || run.status === "queued",
  );
  const status =
    active?.status ?? (done === members.length ? "completed" : "failed");
  return (
    <tr>
      <td>—</td>
      <td>{formatTime(item.created)}</td>
      <td>评测报告</td>
      <td>{scopeLabel(item.config)}</td>
      <td>{item.config.dataset_size ?? "—"}</td>
      <td>
        {members.length} 组配置 · 完成 {done}/{members.length}
      </td>
      <td>
        <button
          type="button"
          className="link-button button-sm"
          onClick={onEditNote}
        >
          {item.note || "添加备注"}
        </button>
      </td>
      <td>—</td>
      <td>
        <Tag dot tone={runStatus(status).tone}>
          {runStatus(status).label}
        </Tag>
      </td>
      <td>
        <div className="ev-history-actions">
          <button
            type="button"
            className="secondary-button button-sm"
            disabled={deletingId !== null || rerunningId !== null}
            onClick={() => onOpenBatch(batch.id)}
          >
            查看
          </button>
          <button
            type="button"
            className={`secondary-button button-sm${rerunningId === batch.id ? " is-loading" : ""}`}
            disabled={Boolean(active) || running || rerunningId !== null}
            title={
              active
                ? "评测正在运行或排队，不能重跑"
                : running
                  ? "已有评测在运行，跑完再重跑"
                  : "照这份报告里每组的配置重新跑一份，原报告不动"
            }
            onClick={() => {
              setRerunningId(batch.id);
              void onRerunBatch(batch.id).finally(() => setRerunningId(null));
            }}
          >
            重跑
          </button>
          <ConfirmPopover
            danger
            message={`删除这份评测报告及其中 ${members.length} 组配置记录？删除后不可恢复。`}
            confirmText="删除报告"
            onConfirm={async () => {
              if (active) return;
              setDeletingId(batch.id);
              try {
                for (const member of members) await onDelete(member.id);
                setPicked((previous) =>
                  previous.filter(
                    (id) => !members.some((member) => member.id === id),
                  ),
                );
              } finally {
                setDeletingId(null);
              }
            }}
          >
            <button
              type="button"
              className={`delete-button button-sm${deletingId === batch.id ? " is-loading" : ""}`}
              disabled={
                Boolean(active) || deletingId !== null || rerunningId !== null
              }
              title={
                active ? "评测正在运行或排队，不能删除" : "删除整份评测报告"
              }
            >
              删除
            </button>
          </ConfirmPopover>
        </div>
      </td>
    </tr>
  );
}
