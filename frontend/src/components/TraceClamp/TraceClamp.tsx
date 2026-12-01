import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

// 超过 10 行的内容默认只显示前 10 行，下面放「展开更多」。按实际渲染高度判断，自动换行出来的行也算。
// 所在的折叠块没展开时量不到高度，ResizeObserver 会在展开后重新判断。
export function TraceClamp({
  className,
  children,
  as = "pre",
  id,
}: {
  className?: string;
  children: ReactNode;
  as?: "pre" | "div";
  id?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || open) return;
    const check = () =>
      setOver(element.scrollHeight > element.clientHeight + 2);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, [children, open]);
  const Tag = as as "div";
  // 按钮颜色跟着内容块的底色走（推理过程紫、答案琥珀、工具返回绿……），tone 从内容块的类名里取。
  const tone =
    (className ?? "")
      .split(/\s+/)
      .find((name) =>
        ["think", "final", "ret", "raw", "agent-json", "agent-qa-row"].includes(
          name,
        ),
      ) ?? "plain";
  return (
    <div
      className={`agent-clamp-wrap tone-${tone} ${over && !open ? "is-clamped" : ""}`}
    >
      <Tag
        ref={ref as RefObject<HTMLDivElement>}
        id={id}
        className={`${className ?? ""} agent-clamp ${open ? "open" : ""}`}
      >
        {children}
      </Tag>
      {(over || open) && (
        <button
          type="button"
          className="agent-more"
          onClick={() => setOpen(!open)}
        >
          {open ? "收起" : "展开更多"}
        </button>
      )}
    </div>
  );
}
