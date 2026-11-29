import type { EvalGraphHits } from "../../../../types/api/evalRetrievalResults";

export function GraphHitSummary({
  enabled,
  hits,
}: {
  enabled: boolean;
  hits?: EvalGraphHits | null;
}) {
  if (!enabled) return null;
  return (
    <section className="ag-graph-hits" aria-label="图检索命中">
      <strong>图检索命中</strong>
      {hits ? (
        <div>
          实体关系独有 <b>{hits.entity_only}</b> · 全局关系独有{" "}
          <b>{hits.global_only}</b> · 两路共同 <b>{hits.both}</b>
        </div>
      ) : (
        <div>本次记录未保存命中路径，无法统计</div>
      )}
    </section>
  );
}
