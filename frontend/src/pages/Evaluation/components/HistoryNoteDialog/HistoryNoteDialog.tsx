import type { EvalRunBrief } from "../../../../types/api/evalRuns";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { formatTime } from "../../utils/historyDisplay";

export function HistoryNoteDialog({
  noteTarget,
  noteDraft,
  noteSaving,
  noteError,
  setNoteDraft,
  onClose,
  saveNote,
}: {
  noteTarget: EvalRunBrief | null;
  noteDraft: string;
  noteSaving: boolean;
  noteError: string;
  setNoteDraft: (text: string) => void;
  onClose: () => void;
  saveNote: () => Promise<void>;
}) {
  return (
    <DetailDialog
      open={noteTarget !== null}
      title={noteTarget?.note ? "编辑评测备注" : "添加评测备注"}
      onClose={() => {
        if (!noteSaving) onClose();
      }}
      className="ev-run-note-dialog"
    >
      <form
        className="ev-run-note-form"
        onSubmit={(event) => {
          event.preventDefault();
          void saveNote();
        }}
      >
        <p>{noteTarget ? formatTime(noteTarget.created) : ""}</p>
        <label htmlFor="eval-run-note">备注</label>
        <textarea
          id="eval-run-note"
          value={noteDraft}
          onChange={(event) => setNoteDraft(event.target.value)}
          maxLength={1000}
          rows={5}
          disabled={noteSaving}
          autoFocus
        />
        <small>{noteDraft.length} / 1000</small>
        {noteError && <p role="alert">{noteError}</p>}
        <div className="ev-run-note-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={noteSaving}
            onClick={() => setNoteDraft("")}
          >
            清空
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={noteSaving}
            onClick={() => onClose()}
          >
            取消
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={noteSaving}
          >
            {noteSaving ? "保存中…" : "保存"}
          </button>
        </div>
      </form>
    </DetailDialog>
  );
}
