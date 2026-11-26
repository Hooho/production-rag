import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

// 完整提示词里的一段。hover 或聚焦（手机上点一下）时显示说明；指令段点击进入编辑。
// 说明气泡挂到 body 上按视口定位，不会被卡片或导航栏挡住。
export function Segment({
  kind,
  tip,
  onClick,
  children,
}: {
  kind: "edit" | "locked" | "input";
  tip: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const show = () => {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(320, window.innerWidth - 16);
    const left = Math.min(
      Math.max(8, rect.left + 24),
      window.innerWidth - width - 8,
    );
    setStyle(
      rect.top > 120
        ? { left, width, bottom: window.innerHeight - rect.top + 6 }
        : { left, width, top: rect.bottom + 6 },
    );
  };
  const hide = () => setStyle(null);
  return (
    <div
      ref={anchor}
      className={`pr-seg is-${kind}`}
      tabIndex={0}
      role={onClick ? "button" : undefined}
      aria-label={tip}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onClick={onClick}
      onKeyDown={(event) => {
        if (onClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick();
        }
      }}
    >
      {children}
      {style &&
        createPortal(
          <span className="pr-tip" role="tooltip" style={style}>
            {tip}
          </span>,
          document.body,
        )}
    </div>
  );
}
