import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import { CountTable } from "../CountTable/CountTable";
import { DetailButton } from "../DetailButton/DetailButton";
import { groupCounts } from "../../groupCounts";
import type { Detail } from "../../types";

export function TraceEntityRelations({
  graph,
  setDetail,
}: {
  graph: GraphTrace;
  setDetail: (detail: Detail) => void;
}) {
  const settings = graph.settings ?? {};
  return (
    <section className="grt-step">
      <h5>
        ④ 实体的关系
        <small>
          {graph.pipeline ? (
            `完整问题 → 每个实体一跳关系内的向量＋关键词检索，每路最多 ${settings.graph_entity_relation_limit ?? 100} 条 → 融合排名`
          ) : (
            <>
              一跳：找到的实体直接相连的关系，按和问题的相似度排序（相似度 ≥{" "}
              {settings.graph_entity_min_score ?? 0.5}
              ），每个实体最多 {settings.graph_entity_relation_limit ?? 30}{" "}
              条，连到同一个实体的只留一条
            </>
          )}
        </small>
        <DetailButton
          count={graph.entity_relations.length}
          onClick={() => setDetail({ kind: "entityRelations" })}
        />
      </h5>
      {graph.entity_relations.length === 0 ? (
        <p className="grt-empty">没有找到关系</p>
      ) : (
        <CountTable
          first="实体"
          groups={groupCounts(
            graph.entity_relations.map((row) => ({
              ...row,
              kept: true,
              rerank_score: undefined,
              score: row.recall_fusion_score ?? row.fusion_score ?? row.score,
            })),
            (item) => item.entity_name ?? item.entity_id,
            (item) => item.category,
          )}
          unit="条关系"
          distinctLabel="关系类型"
          onDetail={(key) =>
            setDetail({ kind: "entityRelations", dim: "entity", value: key })
          }
        />
      )}
    </section>
  );
}
