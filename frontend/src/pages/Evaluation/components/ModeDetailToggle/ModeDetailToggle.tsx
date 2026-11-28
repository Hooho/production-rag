// 汇总卡片下面的展开 / 收起：控制资料量、检索、轮数、耗时、输入 token 和模型配置这几行。
export function ModeDetailToggle({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="ev-link ag-mode-toggle"
      aria-expanded={open}
      onClick={() => onToggle(!open)}
    >
      {open ? "收起资料量、耗时和模型配置" : "展开资料量、耗时和模型配置"}
    </button>
  );
}
