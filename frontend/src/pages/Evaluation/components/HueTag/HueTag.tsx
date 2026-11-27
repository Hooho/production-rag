import { Tag } from "../../../../components/Tag/Tag";
import { labelHue } from "../../../../utils/hues";

// 固定的分类标签（评测类型、运行模式）：颜色按名字固定。
export function HueTag({ label, size }: { label: string; size?: "sm" | "md" }) {
  return (
    <Tag hue={labelHue(label)} size={size}>
      {label}
    </Tag>
  );
}
