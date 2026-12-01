export type DetailTab = "overview" | "questions" | "sweep" | "variants";
// 勾了 Agent 的检索评测：第一层按模式分页签（对比、固定流程、Agent），固定流程里再分原来的四个子页签。
export type ModeTab = "compare" | "fixed" | "agent";
export const MODE_TAB_LABELS: Record<ModeTab, string> = {
  compare: "对比",
  fixed: "固定流程",
  agent: "Agent",
};
export const DETAIL_TAB_LABELS: Record<DetailTab, string> = {
  overview: "总览",
  questions: "逐题明细",
  sweep: "阈值与段数",
  variants: "消融与参数",
};
