// 记忆分两种：会话记忆（短期，同一个会话里的对话，按会话存）和长期记忆（跨会话的用户偏好、身份，按用户存）。
export function MemoryTabs({
  active,
  onNavigate,
}: {
  active: "session" | "long";
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="mem-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={active === "session"}
        className={active === "session" ? "is-active" : ""}
        onClick={() => onNavigate("/memory")}
      >
        会话记忆<small>短期 · 每个会话各自记</small>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "long"}
        className={active === "long" ? "is-active" : ""}
        onClick={() => onNavigate("/memory/long")}
      >
        长期记忆<small>跨会话 · 记住你本人</small>
      </button>
    </div>
  );
}
