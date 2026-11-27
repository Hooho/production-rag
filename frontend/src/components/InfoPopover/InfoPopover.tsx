import {
  cloneElement,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { useAnchoredBubble } from "../../hooks/useAnchoredBubble";

// 点按钮在旁边显示一段内容（例如浮窗里卡片的「原文」）。只读内容用它；要确认的操作用 ConfirmPopover。
export function InfoPopover({
  title,
  children,
  content,
}: {
  title?: ReactNode;
  // 气泡里的内容，打开时才渲染。
  content: () => ReactNode;
  children: ReactElement<{
    onClick?: (event: MouseEvent<HTMLElement>) => void;
  }>;
}) {
  const [open, setOpen] = useState(false);
  const { anchor, bubble, place, style } = useAnchoredBubble(open, setOpen);
  const trigger = cloneElement(children, {
    ref: (node: HTMLElement | null) => {
      anchor.current = node;
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setOpen(!open);
    },
    "aria-haspopup": "dialog",
    "aria-expanded": open,
  } as never);
  return (
    <>
      {trigger}
      {open && (
        <div
          ref={bubble}
          popover="manual"
          role="dialog"
          aria-modal="false"
          className={`anchored-popover info-popover is-${place?.side ?? "top"}`}
          onClick={(event) => event.stopPropagation()}
          style={style}
        >
          <div className="info-popover-head">
            {title && <strong>{title}</strong>}
            <button
              type="button"
              className="link-button button-sm"
              onClick={() => setOpen(false)}
            >
              关闭
            </button>
          </div>
          <div className="info-popover-body">{content()}</div>
          <span
            className="anchored-popover-arrow"
            style={{ left: place?.arrow ?? 0 }}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
