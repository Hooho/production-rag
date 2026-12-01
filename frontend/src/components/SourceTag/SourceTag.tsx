import { Tag } from "../Tag/Tag";
import { PRESET_HUES } from "../../utils/hues";

// 来源编号按数字固定配色，同一 S 编号在交付列表和检索过程里保持一致。
export function SourceTag({
  id,
  onClick,
  title,
}: {
  id: string;
  onClick?: () => void;
  title?: string;
}) {
  const number = Number(id.match(/^S(\d+)$/)?.[1]);
  const hue =
    number > 0 ? PRESET_HUES[(number - 1) % PRESET_HUES.length] : true;
  return (
    <Tag hue={hue} size="sm" mono onClick={onClick} title={title}>
      {id}
    </Tag>
  );
}
