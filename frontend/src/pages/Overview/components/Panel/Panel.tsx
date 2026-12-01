import styles from "./Panel.module.css";
import type { ReactNode } from "react";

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
    <div className={styles["ov-panel"]}>
      <h2>{title}</h2>
      <p>{note}</p>
      {children}
    </div>
  );
}
