import type { ReactNode } from "react";
import type { RetrievalDiagnosticsData } from "../../../../types/api/retrievalTypes";
import type { TraceStep } from "../../../../types/api/chat";
import { METHOD_LABELS } from "../../../../components/RetrievalDiagnostics/constants";
import type { DiagnosticsPart } from "../../../../components/RetrievalDiagnostics/types";
import { splitReturned } from "../../../../components/RetrievalDiagnostics/utils/candidates";

// 处理阶段里，一次检索（retrieval 步骤）拆成三步显示：权限范围 → 混合检索 → 重排与过滤。
// 后端仍是一条 retrieval 记录（追踪摘要、知识巡检、评测都读它），这里按诊断里的数据拆开，耗时用诊断里记的每步耗时。
// 正在进行、失败、没有诊断的检索照原样显示一步。
type TraceRow = {
  step: TraceStep;
  part?: DiagnosticsPart;
  title?: string;
  detail?: ReactNode;
  duration?: number;
};
export const PART_PURPOSES: Record<DiagnosticsPart, string> = {
  scope: "按登录身份查出可检索的文档和图谱，作为查询条件交给每一路检索",
  recall:
    "向量、关键词、图检索各自召回，用 RRF 按名次融合；只被图找到的分片按图的名次单独进重排",
  rerank: "重排候选，按相关性阈值和返回上限决定交给回答模型的资料",
};

export function traceRows(
  steps: TraceStep[],
  drill?: {
    onPool?: (data: RetrievalDiagnosticsData) => void;
    onReturned?: (data: RetrievalDiagnosticsData) => void;
  },
): TraceRow[] {
  const rows: TraceRow[] = [];
  for (const step of steps) {
    const data = step.result?.diagnostics as
      | RetrievalDiagnosticsData
      | undefined;
    if (step.id !== "retrieval" || step.status === "failed" || !data?.config) {
      rows.push({ step });
      continue;
    }
    const stats = (step.result?.stats ?? {}) as Record<string, number>;
    const timings = data.timings ?? {};
    const candidates = data.candidates ?? [];
    let hits = 0;
    for (const list of data.lists ?? []) hits += list.hits.length;
    // 真正交给回答模型的来源数：并入父块的分片不单独成源，不能算成一条来源。
    const returned = splitReturned(candidates).owners.length;
    const pooled = candidates.filter(
      (item) => item.status !== "not_in_pool",
    ).length;
    const methods = (data.config.methods ?? ["dense", "keyword"]).map(
      (method) => METHOD_LABELS[method] ?? method,
    );
    if (data.scope)
      rows.push({
        step,
        part: "scope",
        title: "权限范围",
        detail: `可检索 ${data.scope.total} 份文档${
          data.scope.graph_versions
            ? `，其中 ${data.scope.graph_versions.length} 份有生效图谱`
            : ""
        }`,
        duration: timings.scope_ms,
      });
    rows.push({
      step,
      part: "recall",
      title: "混合检索",
      detail: `${methods.join(" + ")}，共返回 ${hits} 个分片，去重后 ${candidates.length} 个`,
      duration: timings.recall_ms ?? stats.recall_ms,
    });
    rows.push({
      step,
      part: "rerank",
      title: "重排与过滤",
      // 两个数字都能点开看具体是哪几个分片：候选池一份、最终返回的一份。
      // 包一层 span：本步结果那格是 grid，直接放 fragment 会把两个数字拆成两行。
      detail: drill?.onPool ? (
        <span>
          <button
            type="button"
            className="link-button"
            onClick={() => drill.onPool?.(data)}
          >
            {data.config.reranked ? pooled : candidates.length} 个候选
          </button>
          {" → "}
          <button
            type="button"
            className="link-button"
            onClick={() => drill.onReturned?.(data)}
          >
            返回 {returned} 个
          </button>
        </span>
      ) : (
        `${data.config.reranked ? pooled : candidates.length} 个候选 → 返回 ${returned} 个`
      ),
      duration: timings.rerank_ms ?? stats.rerank_ms,
    });
  }
  return rows;
}
