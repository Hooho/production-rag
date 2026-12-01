import { useEffect, useRef, useState } from "react";

// 摘要可能很长：默认最多显示 150px 高，超出的部分渐隐，点「展开全部」看完整内容。
const SUMMARY_MAX = 150;
export function Summary({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (element) setOverflow(element.scrollHeight > SUMMARY_MAX + 4);
  }, [text]);
  return (
    <div
      className={`mem-summary-wrap${overflow && !open ? " is-clamped" : ""}`}
    >
      <p
        ref={ref}
        className="mem-summary"
        style={overflow && !open ? { maxHeight: SUMMARY_MAX } : undefined}
      >
        {text}
      </p>
      {overflow && (
        <button
          type="button"
          className="mem-more mem-summary-toggle"
          onClick={() => setOpen(!open)}
        >
          {open ? "收起" : "展开全部"}
        </button>
      )}
    </div>
  );
}
