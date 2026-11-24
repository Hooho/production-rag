import type { ReactNode } from "react";
import styles from "./Clamp.module.css";

// 处理步骤中的长内容默认折叠，点击展开全文。
const CLAMP_CHARACTERS = 120;
const CLAMP_LINES = 3;

function isLongText(text: string) {
  return (
    text.length > CLAMP_CHARACTERS || text.split("\n").length > CLAMP_LINES
  );
}

export function Clamp({
  text,
  children,
}: {
  text: string;
  children?: ReactNode;
}) {
  const body = children ?? text;
  if (!isLongText(text)) return <>{body}</>;
  return (
    <details className={styles.root}>
      <summary>
        <span className={styles.body}>{body}</span>
        <span className={styles.toggle}>
          <span className={styles.more}>展开（{text.length} 字）</span>
          <span className={styles.less}>收起</span>
        </span>
      </summary>
    </details>
  );
}
