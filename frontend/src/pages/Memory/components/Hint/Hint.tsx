import { useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

// 提示气泡挂到 body 上、按视口定位：放在图标里时会被左侧导航栏挡住，在表格里还会被滚动容器裁掉。
// 默认在图标下方居中，左右不超出视口；下方放不下时放到上方。
const BUBBLE_WIDTH = 260;
export function Hint({ text }: { text: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const show = () => {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(BUBBLE_WIDTH, window.innerWidth - 16);
    const left = Math.min(
      Math.max(8, rect.left + rect.width / 2 - width / 2),
      window.innerWidth - width - 8,
    );
    const below = window.innerHeight - rect.bottom > 160;
    setStyle(
      below
        ? { left, width, top: rect.bottom + 6 }
        : { left, width, bottom: window.innerHeight - rect.top + 6 },
    );
  };
  const hide = () => setStyle(null);
  return (
    <span
      ref={anchor}
      className="mem-hint"
      tabIndex={0}
      aria-label={text}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      ?
      {style &&
        createPortal(
          <span className="mem-hint-bubble" role="tooltip" style={style}>
            {text}
          </span>,
          document.body,
        )}
    </span>
  );
}
