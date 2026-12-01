import type { DocumentVisibility } from "../../../types/api/documentTypes";
import type { Group } from "../../../types/api/users";

export const VISIBILITY_OPTIONS: Array<{
  value: DocumentVisibility;
  label: string;
  hint: string;
}> = [
  { value: "private", label: "仅自己", hint: "只有你能检索和查看" },
  {
    value: "shared",
    label: "指定部门",
    hint: "你和所选部门的成员可以检索和查看",
  },
  { value: "public", label: "所有人", hint: "所有登录用户都可以检索和查看" },
];

// 可见范围的简短文案；共享时列出部门名称。
export function visibilityLabel(
  visibility: DocumentVisibility | undefined,
  groups: string[] | undefined,
  allGroups: Group[],
) {
  if (visibility === "public") return "所有人可见";
  if (visibility === "shared") {
    const names = (groups ?? []).map(
      (id) => allGroups.find((group) => group.id === id)?.name ?? id,
    );
    return `共享：${names.join("、") || "未选部门"}`;
  }
  return "仅自己";
}

// 选择可见范围：三选一，选"指定部门"时再勾选部门。上传新文档和修改权限共用。
// 普通用户选「所有人」要管理员审核：公开文档会进入所有人的检索结果，里面的注入指令会影响所有人。
