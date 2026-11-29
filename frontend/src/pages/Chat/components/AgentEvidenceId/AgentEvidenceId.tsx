import type { CSSProperties } from "react";
import { toolHue } from "../../utils/agentTraceLabels";

export function AgentEvidenceId({
  id,
  fresh = false,
  cited = false,
}: {
  id: string;
  fresh?: boolean;
  cited?: boolean;
}) {
  const kind = id[0] === "O" ? "o" : id[0] === "D" ? "d" : "s";
  // 编号的颜色跟着产出它的工具：S、G（图谱关系）是 search_knowledge，O 是 lookup_order，D 是 query_data。
  const hue = toolHue(
    kind === "o"
      ? "lookup_order"
      : kind === "d"
        ? "query_data"
        : "search_knowledge",
  );
  return (
    <span
      className={`agent-rid ${kind} ${fresh ? "new" : ""} ${cited ? "cited" : ""}`}
      style={{ "--tool-h": hue } as CSSProperties}
      title={cited ? "回答引用了这条" : undefined}
    >
      {fresh ? "+" : ""}
      {id}
    </span>
  );
}
