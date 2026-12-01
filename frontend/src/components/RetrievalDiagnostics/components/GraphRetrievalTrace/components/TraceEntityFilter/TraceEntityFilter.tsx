import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import { CountTable } from "../CountTable/CountTable";
import { DetailButton } from "../DetailButton/DetailButton";
import { groupCounts } from "../../groupCounts";
import type { Detail } from "../../types";

export function TraceEntityFilter({
  graph,
  setDetail,
  literalEntities,
}: {
  graph: GraphTrace;
  setDetail: (detail: Detail) => void;
  literalEntities: ReadonlySet<string>;
}) {
  const settings = graph.settings ?? {};
  return (
    <section className="grt-step">
      <h5>
        ③ 实体过滤
        <small>
          完整问题消歧 → 按归属合并 → 每个关键词最多{" "}
          {settings.graph_entity_top_k ?? 6} 个实体
        </small>
        <DetailButton
          count={graph.name_matches.length}
          onClick={() => setDetail({ kind: "entityFilter" })}
        />
      </h5>
      {graph.name_score_query && (
        <p className="grt-note">
          <button
            type="button"
            className="secondary-button button-sm"
            onClick={() => setDetail({ kind: "entityFilter" })}
          >
            完整问题消歧过滤 · 查看分数与差距
          </button>{" "}
          消歧过滤：用完整问题「{graph.name_score_query}
          」与候选的名字、类型、描述计算相似度；
          每个关键词以字面命中最高分为基准，无字面命中则取向量候选最高分，
          比基准低超过 {settings.graph_entity_score_gap ?? 0.03}{" "}
          的去掉，再限制实体数量。
        </p>
      )}
      {!graph.name_score_query && (
        <p className="grt-note">
          历史记录未保存完整问题消歧信息，以下展示当时的实体筛选结果。
        </p>
      )}
      {graph.name_matches.length === 0 ? (
        <p className="grt-empty">没有匹配到名字</p>
      ) : (
        <CountTable
          first="具体关键词"
          groups={groupCounts(
            graph.name_matches,
            (item) => item.keyword,
            (item) => item.entity_name ?? item.entity_id,
          )}
          unit="个名字"
          distinctLabel="留下的实体"
          renderDistinct={(group) => (
            <span className="grt-entity-list">
              {[...group.distinct.keys()].map((name) => (
                <span key={name}>
                  {name}
                  {literalEntities.has(`${group.key}|${name}`) && (
                    <small className="grt-literal">字面</small>
                  )}
                </span>
              ))}
            </span>
          )}
          onDetail={(key) =>
            setDetail({ kind: "entityFilter", dim: "keyword", value: key })
          }
        />
      )}
      <p className="grt-summary">
        {graph.entities.length
          ? `合计找到 ${graph.entities.length} 个实体`
          : "没有找到实体"}
      </p>
    </section>
  );
}
