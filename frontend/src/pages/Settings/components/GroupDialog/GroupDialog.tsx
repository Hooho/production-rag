export function GroupDialog({
  editing,
  groupName,
  busy,
  onNameChange,
  onClose,
  onSubmit,
}: {
  editing: boolean;
  groupName: string;
  busy: boolean;
  onNameChange: (name: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <div
      className="settings-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-modal-title"
      >
        <div className="settings-modal-header">
          <div>
            <h2 id="group-modal-title">{editing ? "编辑部门" : "添加部门"}</h2>
            <p className="settings-hint">
              {editing
                ? "部门编号用于关联数据，编辑时不可修改。"
                : "创建后可用于用户归属、文档共享和数据权限。"}
            </p>
          </div>
          <button
            type="button"
            className="settings-modal-close"
            aria-label="关闭"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <form
          className="settings-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <label>
            部门名称
            <input
              value={groupName}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="例如 销售部"
              autoFocus
            />
          </label>
          <div className="settings-modal-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={onClose}
            >
              取消
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={busy || !groupName.trim()}
            >
              {busy ? "保存中…" : editing ? "保存修改" : "添加部门"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
