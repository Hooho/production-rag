import styles from "./Breakdown.module.css";
import { count, percent } from "../../utils/overviewFormat";
import panels from "../../OverviewPanels.module.css";
import { Empty } from "../Empty/Empty";

export function Breakdown({
  items,
  emptyText,
}: {
  items: { key: string; label: string; count: number }[];
  emptyText?: string;
}) {
  if (items.length === 0) return <Empty text={emptyText} />;
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const max = Math.max(...items.map((item) => item.count));
  return (
    <ul className={styles["ov-breakdown"]}>
      {items.map((item) => (
        <li key={item.key}>
          <span className={styles["ov-breakdown-label"]}>{item.label}</span>
          <span className={panels["ov-breakdown-track"]}>
            <span
              className={panels["ov-inline-bar"]}
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </span>
          <span className={styles["ov-breakdown-value"]}>
            {count(item.count)}
            <small>{percent(item.count / total)}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
