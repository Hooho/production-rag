import { errorText } from "../../../../components/Toast/Toast";
import EvalPreludeEditor from "../EvalPreludeEditor/EvalPreludeEditor";
import { saveEvalDatasetPrelude } from "../../../../dao/evalDataset";
import type { EvalPreludeTurn } from "../../../../types/api/evalDataset";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import type { EvalItem } from "../../../../types/api/evalDataset";

export function DatasetPreludeDialog({
  contextTarget,
  contextDraft,
  setContextDraft,
  contextSaving,
  setContextSaving,
  setContextTarget,
  onToast,
  onSaved,
}: {
  contextTarget: EvalItem;
  contextDraft: EvalPreludeTurn[];
  setContextDraft: (value: EvalPreludeTurn[]) => void;
  contextSaving: boolean;
  setContextSaving: (value: boolean) => void;
  setContextTarget: (value: EvalItem | null) => void;
  onToast: (kind: "error" | "success", message: string) => void;
  onSaved: () => Promise<void>;
}) {
  return (
    <DetailDialog
      open
      title={`前置对话 · ${contextTarget.id}`}
      onClose={() => {
        if (contextSaving) return;
        if (
          JSON.stringify(contextDraft) !==
          JSON.stringify(contextTarget.prelude ?? [])
        ) {
          onToast("error", "前置对话尚未保存，请保存或点击取消放弃修改。");
          return;
        }
        setContextTarget(null);
      }}
    >
      <p>{contextTarget.question}</p>
      <EvalPreludeEditor value={contextDraft} onChange={setContextDraft} />
      <div className="rg-buttons">
        <ConfirmPopover
          when={
            JSON.stringify(contextDraft) !==
            JSON.stringify(contextTarget.prelude ?? [])
          }
          message="当前前置问答的未保存修改将丢失。"
          confirmText="放弃修改"
          onConfirm={() => setContextTarget(null)}
        >
          <button
            type="button"
            className="secondary-button"
            disabled={contextSaving}
          >
            取消
          </button>
        </ConfirmPopover>
        <button
          type="button"
          className={`primary-button${contextSaving ? " is-loading" : ""}`}
          disabled={
            contextSaving ||
            contextDraft.some((turn) => !turn.confirmed) ||
            (contextTarget.type === "多轮追问" && !contextDraft.length)
          }
          onClick={async () => {
            setContextSaving(true);
            try {
              await saveEvalDatasetPrelude(contextTarget.id, contextDraft);
              await onSaved();
              setContextTarget(null);
              onToast("success", "前置对话已保存");
            } catch (reason) {
              onToast("error", errorText(reason));
            } finally {
              setContextSaving(false);
            }
          }}
        >
          保存
        </button>
      </div>
    </DetailDialog>
  );
}
