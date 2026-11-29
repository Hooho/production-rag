import type { DocumentVisibility } from "../../../../types/api/documentTypes";
import type { Group } from "../../../../types/api/users";
import { VISIBILITY_OPTIONS } from "../../utils/visibility";

export function PermissionPicker({
  visibility,
  groups,
  allGroups,
  isAdmin,
  onChange,
}: {
  visibility: DocumentVisibility;
  groups: string[];
  allGroups: Group[];
  isAdmin: boolean;
  onChange: (visibility: DocumentVisibility, groups: string[]) => void;
}) {
  const options = VISIBILITY_OPTIONS.map((option) =>
    option.value === "public" && !isAdmin
      ? {
          ...option,
          label: "所有人（需审核）",
          hint: "提交公开申请，管理员审核通过后所有登录用户都可以检索和查看",
        }
      : option,
  );
  function toggleGroup(groupId: string) {
    const next = groups.includes(groupId)
      ? groups.filter((item) => item !== groupId)
      : [...groups, groupId];
    onChange(visibility, next);
  }
  return (
    <fieldset className="permission-picker">
      <legend>可见范围</legend>
      <div className="permission-options">
        {options.map((option) => (
          <label
            className={visibility === option.value ? "is-active" : ""}
            key={option.value}
          >
            <input
              type="radio"
              checked={visibility === option.value}
              onChange={() => onChange(option.value, groups)}
            />
            <strong>{option.label}</strong>
            <small>{option.hint}</small>
          </label>
        ))}
      </div>
      {visibility === "shared" &&
        (allGroups.length === 0 ? (
          <p className="permission-empty">
            还没有部门，请管理员在"设置 → 部门"中创建。
          </p>
        ) : (
          <div className="permission-groups">
            {allGroups.map((group) => (
              <label key={group.id}>
                <input
                  type="checkbox"
                  checked={groups.includes(group.id)}
                  onChange={() => toggleGroup(group.id)}
                />
                {group.name}
              </label>
            ))}
          </div>
        ))}
    </fieldset>
  );
}

// 文档详情里的可见范围：上传者可以修改并保存，其他人只能查看。
