import { useState } from "react";

// 回答往往很长，默认只显示前三行，点击展开全文。
export function ClampText({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 160;
  return (
    <div className={`mem-answer ${open || !long ? "is-open" : ""}`}>
      <span className="mem-role">{label}</span>
      {text}
      {long && (
        <button
          type="button"
          className="mem-more"
          onClick={() => setOpen(!open)}
        >
          {open ? "收起" : "展开"}
        </button>
      )}
    </div>
  );
}
