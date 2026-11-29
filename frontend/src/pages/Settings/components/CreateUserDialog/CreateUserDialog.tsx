import type { Group } from "../../../../types/api/users";

export function CreateUserDialog({
  username,
  password,
  isAdmin,
  newGroups,
  groups,
  busy,
  onUsernameChange,
  onPasswordChange,
  onAdminChange,
  onToggleGroup,
  onClose,
  onSubmit,
}: {
  username: string;
  password: string;
  isAdmin: boolean;
  newGroups: string[];
  groups: Group[];
  busy: boolean;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onAdminChange: (value: boolean) => void;
  onToggleGroup: (id: string) => void;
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
        className="settings-modal user-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
      >
        <div className="settings-modal-header">
          <div>
            <h2 id="user-modal-title">新建用户</h2>
            <p className="settings-hint">
              设置账号密码，并选择管理员身份和所属部门。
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
          <div className="user-modal-fields">
            <label>
              用户名
              <input
                value={username}
                onChange={(event) => onUsernameChange(event.target.value)}
                placeholder="3～32 位小写字母、数字"
                autoComplete="off"
                autoFocus
              />
            </label>
            <label>
              初始密码
              <input
                type="password"
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
                placeholder="至少 8 位"
                autoComplete="new-password"
              />
            </label>
          </div>
          <div className="user-modal-groups">
            <span className="settings-field-label">选择部门</span>
            <div className="user-checks">
              <label>
                <input
                  type="checkbox"
                  checked={isAdmin}
                  onChange={(event) => onAdminChange(event.target.checked)}
                />
                管理员
              </label>
              {groups.map((group) => (
                <label key={group.id}>
                  <input
                    type="checkbox"
                    checked={newGroups.includes(group.id)}
                    onChange={() => onToggleGroup(group.id)}
                  />
                  {group.name}
                </label>
              ))}
            </div>
          </div>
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
              disabled={busy || !username.trim() || password.length < 8}
            >
              {busy ? "创建中…" : "创建用户"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
