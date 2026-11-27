import { Tag } from "../../../../components/Tag/Tag";
import { labelHue } from "../../../../utils/hues";

// 题目类型标签：颜色按类型在这一组题里第一次出现的顺序取（hueMap）。
export function TypeTag({
  type,
  hues,
}: {
  type: string | null | undefined;
  hues: Map<string, number>;
}) {
  if (!type) return null;
  return <Tag hue={hues.get(type) ?? labelHue(type)}>{type}</Tag>;
}
