import { Clamp } from "../../../../components/Clamp/Clamp";
import {
  durationTitle,
  formatDuration,
  isDurationField,
} from "../../../../utils/format";
import { formatResultLabel } from "../../../../utils/formatResultLabel";
import { formatResultValue } from "../../utils/formatResultValue";
import { ResultFieldHelp } from "../ResultFieldHelp/ResultFieldHelp";
import styles from "./ResultFieldValue.module.css";

// 把普通对象展开成带字段说明的嵌套结果，避免 stats 等对象被压成一整行文本。
// 步骤里的长内容统一折叠：超过 120 字或 3 行时默认只显示第一行，点击展开全文。
// 以前滚动摘要、工具回答、失败原因等长文本整段铺开，把后面的字段挤得很远。
const CLAMP_ITEMS = 3;

// field 是字段名：以 _ms 结尾的耗时字段按时分秒显示（以前 total_duration_ms 只显示一个裸数字）。
export function ResultFieldValue({
  value,
  field,
}: {
  value: unknown;
  field?: string;
}) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    // 嵌套对象（Token 用量、统计等）没有记录原始顺序，MySQL 读回来的顺序又和实时显示不同，统一按键名排序固定下来。
    return (
      <div className={styles.nested}>
        {Object.entries(value)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, nested]) => (
            <div className={styles.nestedRow} key={key}>
              <span>{formatResultLabel(key)}</span>
              <div>
                <ResultFieldValue value={nested} field={key} />
                <ResultFieldHelp field={key} value={nested} />
              </div>
            </div>
          ))}
      </div>
    );
  }
  if (isDurationField(field, value))
    return (
      <strong title={durationTitle(value)}>{formatDuration(value)}</strong>
    );
  // 列表超过 3 项时先显示前 3 项，其余折叠；一项一行改成横着排。
  if (Array.isArray(value) && value.length > CLAMP_ITEMS) {
    const items: string[] = [];
    for (const item of value) items.push(formatResultValue(item));
    return (
      <details className="clamp clamp-list">
        <summary>
          {/* 全部项都放在标题行里：收起时靠 CSS 只显示前 3 项，展开后全部横着排在一行。 */}
          <strong className="clamp-items">
            {items.map((item, index) => (
              <span className="clamp-item" key={index}>
                {item}
              </span>
            ))}
          </strong>
          <span className="clamp-toggle">
            <span className="clamp-more">展开全部 {items.length} 项</span>
            <span className="clamp-less">收起</span>
          </span>
        </summary>
      </details>
    );
  }
  const text = formatResultValue(value);
  return (
    <Clamp text={text}>
      <strong>{text}</strong>
    </Clamp>
  );
}
