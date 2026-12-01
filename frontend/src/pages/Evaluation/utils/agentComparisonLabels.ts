import type { EvalCompareKey } from "../../../types/api/evalAgentResults";

export const COMPARE_LABELS: Record<EvalCompareKey, string> = {
  agent_only: "只有 Agent 命中",
  fixed_only: "只有固定流程命中",
  neither: "都没命中",
  both: "都命中",
};
