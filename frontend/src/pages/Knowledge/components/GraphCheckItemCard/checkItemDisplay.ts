import type { CheckReport } from "../../../../dao/graphChecks";
import type { HighlightGroup } from "../../../../components/HighlightedText/HighlightedText";

export type Item = Record<string, unknown> & { id: string };
// 打开原文浮窗；groups 是要高亮的实体名字和原文引用（HighlightedText）。
export type ShowOriginal = (
  title: string,
  body: string,
  groups?: HighlightGroup[],
) => void;
export type Decision = NonNullable<CheckReport["decisions"]>[string];

export function text(value: unknown) {
  return value === null || value === undefined ? "" : String(value);
}
