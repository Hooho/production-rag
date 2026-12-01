import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import Table from "../../../../../Table/Table";
import { CHUNK_TABLES, mergeChunkTables } from "../../chunkTables";
import type { Detail } from "../../types";

export function TraceChunkSources({
  graph,
  setDetail,
}: {
  graph: GraphTrace;
  setDetail: (detail: Detail) => void;
}) {
  return (
    <section className="grt-step">
      <h5>
        {graph.pipeline ? "⑦ 取分片" : "⑥ 取分片"}
        <small>
          {graph.pipeline
            ? "保留关系的出处分片，同一片去重并保留关系 ID；按关系选择顺序排列。其他路也找到的分片参加 RRF 融合；只被图找到的按这个顺序单独进重排（有上限）。"
            : "关系的出处分片，同一片去重，名次按这一片对应的关系里相似度最高的那条"}
        </small>
      </h5>
      {graph.pipeline ? (
        <button
          type="button"
          className="secondary-button"
          title="查看去重后的分片、对应关系和原文"
          onClick={() => setDetail({ kind: "chunksAll" })}
        >
          留下{" "}
          {graph.relation_candidate_counts?.kept ??
            new Set(
              [...graph.entity_relations, ...graph.relation_matches]
                .filter((row) => row.kept)
                .map((row) => row.relation_id),
            ).size}{" "}
          条关系 → 去重得到{" "}
          {graph.counts?.chunks ?? mergeChunkTables(graph.tables).length}{" "}
          个分片　›
        </button>
      ) : (
        <>
          <Table className="diag-table grt-table grt-count-table">
            <thead>
              <tr>
                <th>排名表</th>
                <th>分片</th>
                <th>来自关系</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(["entity", "relation"] as const).map((name) => {
                const rows = graph.tables[name];
                const kept = rows.filter((row) => row.kept !== false).length;
                const linked = new Set(rows.flatMap((row) => row.relation_ids))
                  .size;
                return (
                  <tr key={name}>
                    <td>{CHUNK_TABLES[name]}</td>
                    <td className="num">
                      {kept} 个
                      {rows.length > kept ? (
                        <small>另有 {rows.length - kept} 个不在当前版本</small>
                      ) : null}
                    </td>
                    <td className="num">{linked} 条</td>
                    <td className="grt-count-action">
                      {rows.length > 0 && (
                        <button
                          type="button"
                          className="link-button button-sm"
                          onClick={() =>
                            setDetail({ kind: "chunks", table: name })
                          }
                        >
                          详情
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <p className="grt-summary">
            {/* 合计这行点开看这批分片：两张表的分片合并去重后的完整清单。 */}
            <button
              type="button"
              className="link-button"
              title="点开看这批分片的完整清单"
              onClick={() => setDetail({ kind: "chunksAll" })}
            >
              合计 {graph.counts?.chunks ?? 0} 个分片
            </button>
            {graph.counts &&
            graph.counts.entity_chunks + graph.counts.relation_chunks >
              graph.counts.chunks
              ? `（两张表有 ${graph.counts.entity_chunks + graph.counts.relation_chunks - graph.counts.chunks} 个重复）`
              : ""}
          </p>
        </>
      )}
    </section>
  );
}
