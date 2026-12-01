import { type CSSProperties } from "react";
import { labelHue } from "../../../../utils/hues";

export function score(value: number | null | undefined) {
  return value === null || value === undefined ? "—" : value.toFixed(2);
}

// 分片序号：分片 id 末尾是这一片的位置（从 0 开始），页面上从第 1 片数（和评测里的一致）。
export function chunkNumber(chunkId?: string | null) {
  const index = chunkId?.match(/:(\d+)$/)?.[1];
  return index === undefined ? null : Number(index) + 1;
}

// 关系类型的颜色和图谱里一致：同一个类型在图谱侧栏和这里是一个颜色（hues.ts 的 labelHue）。
export function categoryStyle(category: string) {
  return { "--tag-h": labelHue(category) } as CSSProperties;
}
