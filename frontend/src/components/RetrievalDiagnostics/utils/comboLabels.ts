import { METHOD_LABELS } from "../constants";

export const comboLabel = (key: string) =>
  key
    .split("+")
    .map((method) => METHOD_LABELS[method] ?? method)
    .join(" + ");
// 组合的名字：表格里那一列和弹窗标题都用它。
export const comboName = (key: string) =>
  key.split("+").length === 3
    ? "三路都找到"
    : key.includes("+")
      ? comboLabel(key)
      : `只有${comboLabel(key)}`;
