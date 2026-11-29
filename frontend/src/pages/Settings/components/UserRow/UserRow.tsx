import type { AuthUser } from "../../../../types/api/auth";
import type { Group } from "../../../../types/api/users";
import { Tag } from "../../../../components/Tag/Tag";

export function UserRow({
  item,
  groups,
  busy,
  currentUser,
  onResetPassword,
  onToggleGroup,
  onToggleDisabled,
}: {
  item: AuthUser;
  groups: Group[];
  busy: boolean;
  currentUser: string;
  onResetPassword: () => void;
  onToggleGroup: (id: string) => void;
  onToggleDisabled: () => void;
}) {
  return (
    <div className={`user-row ${item.disabled ? "is-disabled" : ""}`}>
      <div className="user-name">
        <strong>{item.username}</strong>
        <span className="user-tags">
          <Tag dot tone={item.is_admin ? "accent" : "neutral"}>
            {item.is_admin ? "管理员" : "普通用户"}
          </Tag>
          {item.disabled && (
            <Tag dot tone="danger">
              已停用
            </Tag>
          )}
        </span>
      </div>
      <div className="user-checks">
        {groups.length === 0 ? (
          <small className="settings-hint">无部门</small>
        ) : (
          groups.map((group) => (
            <label key={group.id}>
              <input
                type="checkbox"
                disabled={busy}
                checked={item.groups.includes(group.id)}
                onChange={() => onToggleGroup(group.id)}
              />
              {group.name}
            </label>
          ))
        )}
      </div>
      <div className="user-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={onResetPassword}
        >
          重置密码
        </button>
        {item.username !== currentUser && (
          <button
            type="button"
            className={item.disabled ? "secondary-button" : "delete-button"}
            disabled={busy}
            onClick={onToggleDisabled}
          >
            {item.disabled ? "启用" : "停用"}
          </button>
        )}
      </div>
    </div>
  );
}
