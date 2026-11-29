import type { ShowToast } from "../../../../types/toast";
import { useEffect, useState } from "react";
import { updateDocumentPermission } from "../../../../dao/documents";
import type {
  DocumentVisibility,
  DocumentStatus,
} from "../../../../types/api/documentTypes";
import type { Group } from "../../../../types/api/users";
import { PermissionPicker } from "../PermissionPicker/PermissionPicker";
import { PublishReviewNote } from "../PublishReviewState/PublishReviewState";
import { visibilityLabel } from "../../utils/visibility";

export function PermissionPanel({
  document,
  allGroups,
  isAdmin,
  onToast,
  onSaved,
}: {
  document: DocumentStatus;
  allGroups: Group[];
  isAdmin: boolean;
  onToast: ShowToast;
  onSaved: () => Promise<void>;
}) {
  const [visibility, setVisibility] = useState<DocumentVisibility>(
    document.visibility ?? "private",
  );
  const [groups, setGroups] = useState<string[]>(document.groups ?? []);
  const [saving, setSaving] = useState(false);
  const changed =
    visibility !== (document.visibility ?? "private") ||
    groups.slice().sort().join(",") !==
      (document.groups ?? []).slice().sort().join(",");

  useEffect(() => {
    setVisibility(document.visibility ?? "private");
    setGroups(document.groups ?? []);
    // 提交公开申请后可见范围没变，申请状态变了也要把选项恢复成实际的范围。
  }, [
    document.document_id,
    document.visibility,
    (document.groups ?? []).join(","),
    document.publish_review?.status,
  ]);

  async function save(
    nextVisibility = visibility,
    nextGroups = groups,
    withdraw = false,
  ) {
    setSaving(true);
    try {
      const result = await updateDocumentPermission(
        document.document_id,
        nextVisibility,
        nextGroups,
      );
      await onSaved();
      if (withdraw) onToast("success", "已撤回公开申请。");
      else if (nextVisibility === "public" && result.visibility !== "public")
        onToast(
          "success",
          "已提交公开申请，管理员审核通过后所有人可见；在这之前保持原来的可见范围。",
        );
      else onToast("success", "可见范围已更新，下一次检索立即生效。");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (document.can_edit === false) {
    return (
      <div className="permission-panel is-readonly">
        <span>可见范围</span>
        <strong>
          {visibilityLabel(document.visibility, document.groups, allGroups)}
        </strong>
        <small>由 {document.owner} 上传，只有上传者可以修改</small>
      </div>
    );
  }
  return (
    <div className="permission-panel">
      <PublishReviewNote
        document={document}
        isAdmin={isAdmin}
        allGroups={allGroups}
        busy={saving}
        onWithdraw={() =>
          void save(
            document.visibility ?? "private",
            document.groups ?? [],
            true,
          )
        }
      />
      <PermissionPicker
        visibility={visibility}
        groups={groups}
        allGroups={allGroups}
        isAdmin={isAdmin}
        onChange={(nextVisibility, nextGroups) => {
          setVisibility(nextVisibility);
          setGroups(nextGroups);
        }}
      />
      <div className="permission-actions">
        <button
          className="primary-button"
          disabled={
            !changed ||
            saving ||
            (visibility === "shared" && groups.length === 0)
          }
          onClick={() => void save()}
        >
          {saving ? "保存中…" : "保存可见范围"}
        </button>
      </div>
    </div>
  );
}

// 上传者看到的公开审核状态：申请审核中（可以撤回）、没通过及原因；公开文档提示新版本也要审核。
