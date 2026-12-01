import type { AgentToolResult } from "../../../types/api/agent";

export function evidenceIds(result: AgentToolResult) {
  const trace = result.trace ?? {};
  // 图谱关系的 G 编号接在资料编号后面。
  if (Array.isArray(trace.evidence_ids))
    return [
      ...(trace.evidence_ids as string[]),
      ...(Array.isArray(trace.relation_ids)
        ? (trace.relation_ids as string[])
        : []),
    ];
  if (typeof trace.evidence_id === "string") return [trace.evidence_id];
  return [];
}
