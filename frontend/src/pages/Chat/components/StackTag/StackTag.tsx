import type { ReactNode } from "react";

// 展示后端返回的权威执行结果，包含分流、工具参数和检索命中。
// 模型和组件标签：分四类，一眼区分这一步用了什么——
//   model      模型（实心彩色）：大模型、向量模型、重排模型、本地小模型各一种颜色
//   framework  框架组件（浅底描边）：LangGraph 靛蓝、LangChain 青色
//   store      存储（灰底）：MySQL、PostgreSQL、Redis、Milvus
//   algo       算法和程序规则（白底虚线）：BM25、RRF、阈值过滤、规则匹配、引用检查等
type StackKind = "model" | "framework" | "store" | "algo";
export type StackTagItem = {
  kind: StackKind;
  variant?: string;
  label: string;
  muted?: string;
};
const STACK_ICONS: Record<StackKind, string> = {
  model: "✦",
  framework: "◇",
  store: "▤",
  algo: "ƒ",
};

// muted：试过但没用上（意图识别里没被采纳、调用失败的那一环），颜色变淡，鼠标移上去显示原因。
export function StackTag({
  kind,
  variant,
  children,
  title,
  muted,
}: {
  kind: StackKind;
  variant?: string;
  children: ReactNode;
  title?: string;
  muted?: boolean;
}) {
  return (
    <span
      className={`stack-tag is-${kind}${variant ? ` is-${variant}` : ""}${muted ? " is-muted" : ""}`}
      title={title}
    >
      <i aria-hidden="true">{STACK_ICONS[kind]}</i>
      {children}
    </span>
  );
}
