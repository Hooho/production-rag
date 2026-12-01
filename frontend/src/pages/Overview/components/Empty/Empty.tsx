import styles from "./Empty.module.css";

export function Empty({ text = "这段时间没有数据" }: { text?: string }) {
  return <div className={styles["ov-empty"]}>{text}</div>;
}
