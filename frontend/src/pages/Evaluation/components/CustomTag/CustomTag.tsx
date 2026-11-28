import { Tag } from "../../../../components/Tag/Tag";
import type { ModeCell } from "../../utils/modeSummary/types";

// 「自定义」标记：这一项是这次评测单独指定的，不是跟随系统设置。
export function CustomTag({ cell }: { cell: ModeCell }) {
  return cell.custom ? (
    <Tag tone="accent" size="sm" title="这次评测单独指定的，不是系统设置">
      自定义
    </Tag>
  ) : null;
}
