export function ReviewActions({
  note,
  onNoteChange,
  busy,
  isPublish,
  onDecide,
}: {
  note: string;
  onNoteChange: (note: string) => void;
  busy: boolean;
  isPublish: boolean;
  onDecide: (action: "approve" | "reject") => void;
}) {
  return (
    <div className="dr-actions">
      <textarea
        value={note}
        rows={2}
        maxLength={300}
        placeholder="不通过时填写原因，上传者会在文档详情里看到"
        onChange={(event) => onNoteChange(event.target.value)}
      />
      <div className="dr-buttons">
        <button
          type="button"
          className="secondary-button"
          disabled={busy || !note.trim()}
          onClick={() => onDecide("reject")}
        >
          不通过
        </button>
        <button
          type="button"
          className="primary-button"
          disabled={busy}
          onClick={() => onDecide("approve")}
        >
          {busy
            ? "处理中…"
            : isPublish
              ? "通过，设为所有人可见"
              : "通过，替换当前版本"}
        </button>
      </div>
    </div>
  );
}
