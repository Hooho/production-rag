import { useEffect, useState } from "react";
import {
  createUser,
  listGroups,
  listUsers,
  updateUser,
} from "../../../../dao/users";
import type { Group } from "../../../../types/api/users";
import type { AuthUser } from "../../../../types/api/auth";
import type { ShowToast } from "../../../../types/toast";
import { SettingsLoadingSkeleton } from "../SettingsLoadingSkeleton/SettingsLoadingSkeleton";
import { UserRow } from "../UserRow/UserRow";
import { CreateUserDialog } from "../CreateUserDialog/CreateUserDialog";

// 原来的“用户与部门”把两个管理目标放在同一页；拆成独立 Tab 后，用户页专注账户和归属关系。
export function UserSettings({
  currentUser,
  onToast,
}: {
  currentUser: string;
  onToast: ShowToast;
}) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [newGroups, setNewGroups] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userModalOpen, setUserModalOpen] = useState(false);

  async function reload() {
    const [userResult, groupResult] = await Promise.all([
      listUsers(),
      listGroups(),
    ]);
    setUsers(userResult.users);
    setGroups(groupResult.groups);
  }

  useEffect(() => {
    reload()
      .catch((reason: Error) => onToast("error", reason.message))
      .finally(() => setLoading(false));
  }, []);

  // 执行一次管理操作，成功后刷新列表并提示，失败提示后端返回的原因。
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await action();
      await reload();
      onToast("success", success);
      return true;
    } catch (reason) {
      onToast("error", (reason as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function openUserModal() {
    setUsername("");
    setPassword("");
    setIsAdmin(false);
    setNewGroups([]);
    setUserModalOpen(true);
  }

  function closeUserModal() {
    if (!busy) setUserModalOpen(false);
  }

  async function addUser() {
    const ok = await run(
      () =>
        createUser({
          username: username.trim(),
          password,
          is_admin: isAdmin,
          groups: newGroups,
        }),
      `已创建用户 ${username.trim()}`,
    );
    if (!ok) return;
    setUsername("");
    setPassword("");
    setIsAdmin(false);
    setNewGroups([]);
    setUserModalOpen(false);
  }

  function toggle(list: string[], id: string) {
    return list.includes(id)
      ? list.filter((item) => item !== id)
      : [...list, id];
  }

  // 重置密码后该用户的刷新令牌全部作废，已登录的设备最多 30 分钟后需要用新密码重新登录。
  async function resetPassword(target: string) {
    const value = window.prompt(`为 ${target} 设置新密码（至少 8 位）`);
    if (!value) return;
    await run(
      () => updateUser(target, { password: value }),
      `已重置 ${target} 的密码`,
    );
  }

  return (
    <div className="settings-panel">
      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h2>用户列表</h2>
            <p className="settings-hint">管理账号、管理员身份和所属部门。</p>
          </div>
          <button
            type="button"
            className="primary-button"
            disabled={busy || loading}
            onClick={openUserModal}
          >
            新建用户
          </button>
        </div>
        <div className="user-table">
          {loading ? (
            <SettingsLoadingSkeleton kind="list" />
          ) : (
            users.map((item) => (
              <UserRow
                key={item.username}
                item={item}
                groups={groups}
                busy={busy}
                currentUser={currentUser}
                onResetPassword={() => void resetPassword(item.username)}
                onToggleGroup={(id) =>
                  void run(
                    () =>
                      updateUser(item.username, {
                        groups: toggle(item.groups, id),
                      }),
                    `已更新 ${item.username} 的部门`,
                  )
                }
                onToggleDisabled={() =>
                  void run(
                    () =>
                      updateUser(item.username, { disabled: !item.disabled }),
                    item.disabled
                      ? `已启用 ${item.username}`
                      : `已停用 ${item.username}`,
                  )
                }
              />
            ))
          )}
        </div>
      </section>
      {userModalOpen && (
        <CreateUserDialog
          username={username}
          password={password}
          isAdmin={isAdmin}
          newGroups={newGroups}
          groups={groups}
          busy={busy}
          onUsernameChange={setUsername}
          onPasswordChange={setPassword}
          onAdminChange={setIsAdmin}
          onToggleGroup={(id) => setNewGroups(toggle(newGroups, id))}
          onClose={closeUserModal}
          onSubmit={() => void addUser()}
        />
      )}
    </div>
  );
}
