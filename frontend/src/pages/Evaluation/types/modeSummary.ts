// 两种模式的大卡片：左边固定流程、右边 Agent，每张卡片放这个模式的全部指标，同一行左右对齐好比较。
// 分三块：结果（通过、计分项命中、扩展命中）、过程（检索次数、耗时……）、配置。数字都从逐题结果现算，调参评测和专项共用。
// custom：这一项是这次评测单独指定的（发起时「参数配置」里改过），不是跟随系统设置。
export type ModeCell = {
  value: string;
  note?: string;
  best?: boolean;
  custom?: boolean;
  // 这组配置没开这个能力，这一格没有意义：数字显示「—」，整行变灰，鼠标停上去说原因。
  disabled?: boolean;
  reason?: string;
};
export type ModeRow = {
  group: "result" | "process" | "config";
  label: string;
  fixed?: ModeCell;
  agent?: ModeCell;
};

// Agent 的资料池：按编号顺序，每段记第一次拿到它的那次检索（同一分片再次命中沿用原编号）。
export type PickModes = (
  fixed?: ModeCell,
  agent?: ModeCell,
) => Pick<ModeRow, "fixed" | "agent">;
