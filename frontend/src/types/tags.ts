// 标签的含义 → 语义色，集中在这里定义（样式见 components/Tag/Tag.css，组件见 components/Tag/Tag.tsx）。
// 页面里不再自己写颜色：同一种含义（成功、失败、运行中……）全站同一个颜色，改一处就全站生效。
export type Tone =
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "neutral"
  | "accent"
  | "gold"
  | "silver"
  | "slate";
