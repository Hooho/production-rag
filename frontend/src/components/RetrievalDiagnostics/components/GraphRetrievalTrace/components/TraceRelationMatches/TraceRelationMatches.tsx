import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import { CountTable } from "../CountTable/CountTable";
import { DetailButton } from "../DetailButton/DetailButton";
import { groupCounts } from "../../groupCounts";
import type { Detail } from "../../types";

export function TraceRelationMatches({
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
        ⑤ 找关系
        <small>
          {graph.pipeline ? (
            `完整问题 → 可见关系库向量＋关键词检索，每路最多 ${settings.graph_relation_top_k ?? 100} 条 → 融合排名`
          ) : (
            <>
              概括关键词 → 关系向量（相似度 ≥{" "}
              {settings.graph_relation_min_score ?? 0.5}
              ，每个关键词前 {settings.graph_relation_top_k ?? 20} 条）
            </>
          )}
        </small>
        <DetailButton
          count={graph.relation_matches.length}
          onClick={() => setDetail({ kind: "relationMatches" })}
        />
      </h5>
      {graph.relation_matches.length === 0 ? (
        <p className="grt-empty">没有找到关系</p>
      ) : (
        <CountTable
          first={graph.pipeline ? "完整问题" : "概括关键词"}
          groups={groupCounts(
            graph.relation_matches.map((row) => ({
              ...row,
              kept: true,
              rerank_score: undefined,
              score: row.recall_fusion_score ?? row.fusion_score ?? row.score,
            })),
            (item) => item.keyword,
            (item) => item.category,
          )}
          unit="条关系"
          distinctLabel="关系类型"
          onDetail={(key) =>
            setDetail({ kind: "relationMatches", dim: "keyword", value: key })
          }
        />
      )}
    </section>
  );
}
