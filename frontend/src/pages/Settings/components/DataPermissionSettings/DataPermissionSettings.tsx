import { useEffect, useState } from "react";
import {
  getDataPermissions,
  saveDataPermission,
} from "../../../../dao/businessData";
import type { DataPermissionRow } from "../../../../types/api/businessData";
import { listGroups } from "../../../../dao/users";
import type { Group } from "../../../../types/api/users";
import type { ShowToast } from "../../../../types/toast";
import { SettingsLoadingSkeleton } from "../SettingsLoadingSkeleton/SettingsLoadingSkeleton";

const DATA_ACTIONS: {
  key: "read" | "create" | "update" | "delete";
  label: string;
}[] = [
  { key: "read", label: "查看" },
  { key: "create", label: "新增" },
  { key: "update", label: "修改" },
  { key: "delete", label: "删除" },
];

// 数据权限 Tab（仅管理员）：按部门勾选每种业务数据的查看、新增、修改、删除权限。
// 用户的权限是所在各部门的并集；勾选后立即生效，数据管理页和聊天里的数据查询都按它过滤。
export function DataPermissionSettings({ onToast }: { onToast: ShowToast }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [types, setTypes] = useState<{ key: string; label: string }[]>([]);
  const [rows, setRows] = useState<DataPermissionRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function reload() {
    const [groupResult, permissionResult] = await Promise.all([
      listGroups(),
      getDataPermissions(),
    ]);
    setGroups(groupResult.groups);
    setTypes(permissionResult.types);
    setRows(permissionResult.permissions);
  }

  useEffect(() => {
    reload()
      .catch((reason: Error) => onToast("error", reason.message))
      .finally(() => setLoading(false));
  }, []);

  function find(groupId: string, dataType: string) {
    return rows.find(
      (row) => row.group_id === groupId && row.data_type === dataType,
    );
  }

  // 切换一个权限。取消"查看"时同时取消其他权限（不能看却能改没有意义），后端也按这个规则保存。
  async function toggle(
    groupId: string,
    dataType: string,
    action: "read" | "create" | "update" | "delete",
  ) {
    const row = find(groupId, dataType);
    const flags = {
      read: Boolean(row?.can_read),
      create: Boolean(row?.can_create),
      update: Boolean(row?.can_update),
      delete: Boolean(row?.can_delete),
    };
    flags[action] = !flags[action];
    if (action === "read" && !flags.read) {
      flags.create = false;
      flags.update = false;
      flags.delete = false;
    }
    setBusy(true);
    try {
      await saveDataPermission({
        group_id: groupId,
        data_type: dataType,
        ...flags,
      });
      await reload();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings-panel">
      <section className="settings-section">
        <h2>数据权限</h2>
        <p className="settings-hint">
          管理员拥有全部权限；普通用户的权限是所在各部门权限的并集，没有任何部门的用户看不到业务数据。聊天里的数据查询同样受这里控制，手机号等敏感字段只对有修改权限的人显示完整值。
        </p>
        {loading && <SettingsLoadingSkeleton kind="permissions" />}
        {!loading && groups.length === 0 && (
          <p className="settings-hint">还没有部门，请先在"部门"里创建。</p>
        )}
        {!loading &&
          groups.map((group) => (
            <div className="data-permission-group" key={group.id}>
              <h3>
                {group.name}
                <small>{group.id}</small>
              </h3>
              <div className="data-permission-grid">
                {types.map((item) => (
                  <div className="data-permission-row" key={item.key}>
                    <strong>{item.label}</strong>
                    {DATA_ACTIONS.map((action) => {
                      const row = find(group.id, item.key);
                      const checked = Boolean(row?.[`can_${action.key}`]);
                      return (
                        <label key={action.key}>
                          <input
                            type="checkbox"
                            disabled={busy}
                            checked={checked}
                            onChange={() =>
                              void toggle(group.id, item.key, action.key)
                            }
                          />
                          {action.label}
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          ))}
      </section>
    </div>
  );
}
