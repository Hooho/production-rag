// 专项评测集：每个专项针对一个方向（例如分片超长被截断、多轮对话记忆）检查有没有问题，题目只属于这个专项，
// 不计入调参分数。页面布局和「巡检复测集」一致：列表 → 详情（运行、运行记录、题目）。
export type ShowToast = (kind: "success" | "error", message: string) => void;

export function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (number: number) => String(number).padStart(2, "0");
  const text = `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return date.getFullYear() === new Date().getFullYear()
    ? text
    : `${date.getFullYear()}-${text}`;
}

// 充分性判断结论的简称（完整检索流程，见 app/evaluation/flow.py）。
export const SUFFICIENCY_SHORT: Record<string, string> = {
  sufficient: "够了",
  partial: "只够一部分",
  insufficient: "不够",
};
