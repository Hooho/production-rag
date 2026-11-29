import { useEffect, useState } from "react";
import {
  createGroup,
  deleteGroup,
  listGroups,
  updateGroup,
} from "../../../../dao/users";
import type { Group } from "../../../../types/api/users";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import type { ShowToast } from "../../../../types/toast";
import { SettingsLoadingSkeleton } from "../SettingsLoadingSkeleton/SettingsLoadingSkeleton";
import { GroupDialog } from "../GroupDialog/GroupDialog";

// 部门 Tab（仅管理员）：列表承载日常管理，弹窗承载新增和编辑，避免表单长期占据页面空间。
export function GroupSettings({ onToast }: { onToast: ShowToast }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupName, setGroupName] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  async function reload() {
    const result = await listGroups();
    setGroups(result.groups);
  }

  useEffect(() => {
    reload()
      .catch((reason: Error) => onToast("error", reason.message))
      .finally(() => setLoading(false));
  }, []);

  function openCreate() {
    setEditingId(null);
    setGroupName("");
    setModalMode("create");
  }

  function openEdit(group: Group) {
    setEditingId(group.id);
    setGroupName(group.name);
    setModalMode("edit");
  }

  function closeModal() {
    if (!busy) setModalMode(null);
  }

  // 新增和编辑都在弹窗中提交，成功后刷新列表，保证用户归属和权限页读取到最新名称。
  async function saveGroup() {
    if (!modalMode) return;
    const name = groupName.trim();
    setBusy(true);
    try {
      if (modalMode === "edit") {
        if (!editingId) return;
        await updateGroup(editingId, { name });
      } else {
        await createGroup({ name });
      }
      await reload();
      setGroupName("");
      setEditingId(null);
      setModalMode(null);
      onToast(
        "success",
        modalMode === "edit" ? `已更新部门 ${name}` : `已创建部门 ${name}`,
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // 删除前明确告知关联数据会被清理，避免管理员误删仍在使用的部门。
  async function removeGroup(group: Group) {
    setBusy(true);
    try {
      await deleteGroup(group.id);
      await reload();
      onToast("success", `已删除部门 ${group.name}`);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const editing = modalMode === "edit";

  return (
    <div className="settings-panel">
      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h2>部门列表</h2>
            <p className="settings-hint">
              部门用于文档共享、用户归属和数据权限分配。
            </p>
          </div>
          <button
            type="button"
            className="primary-button"
            disabled={busy || loading}
            onClick={openCreate}
          >
            添加部门
          </button>
        </div>
        <div className="group-table" role="table" aria-label="部门列表">
          <div className="group-row group-header" role="row">
            <span>部门名称</span>
            <span>部门编号</span>
            <span>操作</span>
          </div>
          {loading ? (
            <SettingsLoadingSkeleton kind="list" />
          ) : groups.length === 0 ? (
            <div className="group-empty">还没有部门，点击“添加部门”创建。</div>
          ) : (
            groups.map((group) => (
              <div className="group-row" role="row" key={group.id}>
                <strong>{group.name}</strong>
                <code>{group.id}</code>
                <div className="group-actions">
                  <button
                    type="button"
                    className="settings-text-button"
                    disabled={busy}
                    onClick={() => openEdit(group)}
                  >
                    编辑
                  </button>
                  <ConfirmPopover
                    danger
                    message={`删除部门“${group.name}”？删除后会清理用户归属、文档共享和数据权限中的关联。`}
                    confirmText="删除"
                    onConfirm={() => removeGroup(group)}
                  >
                    <button
                      type="button"
                      className="settings-text-button danger"
                      disabled={busy}
                    >
                      删除
                    </button>
                  </ConfirmPopover>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
      {modalMode && (
        <GroupDialog
          editing={editing}
          groupName={groupName}
          busy={busy}
          onNameChange={setGroupName}
          onClose={closeModal}
          onSubmit={() => void saveGroup()}
        />
      )}
    </div>
  );
}
