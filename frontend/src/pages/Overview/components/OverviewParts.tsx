import type { ReactNode } from "react";
import { count, percent } from "./overviewFormat";
import layout from "../Overview.module.css";
import panels from "./OverviewPanels.module.css";

export function Tile({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className={layout["ov-tile"]}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

export function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <div className={panels["ov-panel"]}>
      <h2>{title}</h2>
      <p>{note}</p>
      {children}
    </div>
  );
}

export function Empty({ text = "这段时间没有数据" }: { text?: string }) {
  return <div className={panels["ov-empty"]}>{text}</div>;
}

// 横向条形：每项一行，条长按最大值的比例，右侧写次数和占比。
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
    <ul className={panels["ov-breakdown"]}>
      {items.map((item) => (
        <li key={item.key}>
          <span className={panels["ov-breakdown-label"]}>{item.label}</span>
          <span className={panels["ov-breakdown-track"]}>
            <span
              className={panels["ov-inline-bar"]}
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </span>
          <span className={panels["ov-breakdown-value"]}>
            {count(item.count)}
            <small>{percent(item.count / total)}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
