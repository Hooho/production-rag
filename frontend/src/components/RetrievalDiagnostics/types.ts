import type { ComponentType, ReactNode } from "react";
import type { RetrievalDiagnosticsData } from "../../types/api/retrievalTypes";

// 检索诊断面板：把后端每一步的计算结果完整展示出来，便于理解一条来源为什么被返回或被丢弃。
// 分三块（docs：claude/graph-retrieval-phase2-plan.md 第一部分第四节）：
//   scope  权限范围：可检索的文档、图检索范围；
//   recall 混合检索：向量 / 关键词 / 图检索三个模块，各自的排名表，再用 RRF 融合；
//   rerank 重排与过滤：重排、阈值、返回上限、整体漏斗、候选明细。
// 处理阶段里一次检索拆成三步显示，每步传自己的 part；补充检索、评测、Agent 里不传 part，三块依次显示。
export type DiagnosticsPart = "scope" | "recall" | "rerank";

export type RetrievalDiagnosticsProps = {
  data: RetrievalDiagnosticsData;
  part?: DiagnosticsPart;
  embeddingModel?: string;
};

// 调用方传入已有的技术标签，公共诊断本身无需引用聊天页的实现。
export type TechnologyTagView = ComponentType<{
  kind: "model" | "framework" | "store" | "algo";
  variant?: string;
  children: ReactNode;
}>;
