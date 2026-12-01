import { useLayoutEffect, useRef, useState } from "react";

export function SourceText({
  text,
  truncated = false,
  open: controlledOpen,
  onToggle,
}: {
  text: string;
  truncated?: boolean;
  open?: boolean;
  onToggle?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const toggle = onToggle ?? (() => setOwnOpen(!ownOpen));
  // 外层"查看检索返回的资料"刚展开前，原文没有尺寸，量不出是否超过 3 行；用 ResizeObserver 在有尺寸后再量一次。
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || open) return;
    const measure = () =>
      setOverflow(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, open]);
  return (
    <>
      <div
        ref={ref}
        className={`inspection-source-text ${open ? "is-open" : ""}`}
      >
        {text}
        {open && truncated && "…（原文较长，只显示了前一部分）"}
      </div>
      {(overflow || open) && (
        <button
          type="button"
          className="inspection-source-toggle"
          onClick={toggle}
        >
          {open ? "收起" : "展开全文"}
        </button>
      )}
    </>
  );
}
