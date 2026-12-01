import type { EvalCompareKey } from "../../../../types/api/evalAgentResults";
import { Tag } from "../../../../components/Tag/Tag";
import type { Tone } from "../../../../types/tags";
import { COMPARE_LABELS } from "../../utils/agentComparisonLabels";

const COMPARE_HINTS: Record<EvalCompareKey, string> = {
  agent_only: "Agent 找到，固定流程没有",
  fixed_only: "固定流程找到，Agent 没有：重点看",
  neither: "两边都没拿全",
  both: "两边都拿全了",
};

// 两边都跑时，能回答的题按两边是否命中分成四类，一行标签。
export function CompareLine({
  counts,
}: {
  counts: Record<EvalCompareKey, number>;
}) {
  const tones: Record<EvalCompareKey, Tone> = {
    agent_only: "info",
    fixed_only: "warning",
    neither: "danger",
    both: "success",
  };
  return (
    <div className="ag-compare-line">
      <span>逐题对比</span>
      {(Object.keys(COMPARE_LABELS) as EvalCompareKey[]).map((key) => (
        <Tag key={key} tone={tones[key]} title={COMPARE_HINTS[key]}>
          {COMPARE_LABELS[key]} {counts[key] ?? 0}
        </Tag>
      ))}
    </div>
  );
}
