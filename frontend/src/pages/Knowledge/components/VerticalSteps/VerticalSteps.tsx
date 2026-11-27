import type { CheckStep } from "../GraphCheckSteps/GraphCheckSteps";

// 竖直步骤条：用在某一步里面的小步骤（例如合并这一步的 找出可疑项 → AI 判断 → …），放在内容左边。
// 已完成：浅绿圆圈打勾、下面的连线是绿色；当前：实心蓝圆圈；没轮到：灰圆圈；失败：红圆圈。
export function VerticalSteps({
  steps,
  selected,
  onSelect,
}: {
  steps: CheckStep[];
  selected: number;
  onSelect: (key: number) => void;
}) {
  return (
    <ol className="gv-steps" role="tablist" aria-orientation="vertical">
      {steps.map((item) => (
        <li
          key={item.key}
          className={`gv-step is-${item.state}${selected === item.key ? " is-selected" : ""}`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={selected === item.key}
            disabled={item.state === "locked"}
            title={item.hint}
            onClick={() => onSelect(item.key)}
          >
            <span className="gv-dot">
              {item.state === "done"
                ? "✓"
                : item.state === "failed"
                  ? "!"
                  : item.key}
            </span>
            <span className="gv-text">
              <strong>
                {item.title}
                {item.elapsed && <em>{item.elapsed}</em>}
              </strong>
              <small>{item.text}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
