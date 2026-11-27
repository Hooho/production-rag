// 箭头式步骤条（图谱检查的 5 步）：每步一个色块，右边箭头嵌进下一步。
// 5 步始终一行、平分宽度，不滚动；文字放不下时省略号截断，悬停看完整标题、状态和说明。
export type CheckStepState =
  | "current" // 当前步骤（未开始 / 待处理 / 检查中）：实心蓝
  | "done" // 已完成：浅绿
  | "skipped" // 已跳过：浅灰
  | "recheck" // 图已变化，需要重新检查：浅橙
  | "failed" // 有失败：浅红
  | "waiting" // 还没轮到：浅灰
  | "locked"; // 暂未开放：浅灰，不能点

export type CheckStep = {
  key: number;
  title: string;
  // 第二行：状态说明
  text: string;
  state: CheckStepState;
  // 检查进行中时，标题后面显示已用时间
  elapsed?: string;
  // 悬停说明（这一步查什么）
  hint?: string;
};

export function GraphCheckSteps({
  steps,
  selected,
  onSelect,
}: {
  steps: CheckStep[];
  selected: number;
  onSelect: (key: number) => void;
}) {
  return (
    <div className="gc-steps">
      <div className="gc-steps-scroll" role="tablist">
        {steps.map((item) => {
          const locked = item.state === "locked";
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              data-step={item.key}
              aria-selected={selected === item.key}
              disabled={locked}
              title={[`${item.key}. ${item.title}`, item.text, item.hint]
                .filter(Boolean)
                .join("\n")}
              className={`gc-step is-${item.state}${selected === item.key ? " is-selected" : ""}`}
              onClick={() => onSelect(item.key)}
            >
              <strong>
                {item.key}. {item.title}
                {item.elapsed && <em>{item.elapsed}</em>}
              </strong>
              <small>{item.text}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
