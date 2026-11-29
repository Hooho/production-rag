import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import Table from "../../../../../Table/Table";
import { DetailButton } from "../DetailButton/DetailButton";
import type { Detail } from "../../types";

export function TraceEntityRecall({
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
        ② 找实体
        <small>
          {graph.name_score_query
            ? `关键词召回候选：字面匹配＋名字向量前 ${settings.graph_name_top_k ?? 10} 个`
            : "关键词字面匹配＋名字向量召回"}
        </small>
        <DetailButton
          count={graph.name_matches.length}
          onClick={() => setDetail({ kind: "names" })}
        />
      </h5>
      <Table className="diag-table grt-table">
        <thead>
          <tr>
            <th>关键词</th>
            <th>召回名字</th>
            <th>归属实体</th>
          </tr>
        </thead>
        <tbody>
          {[...new Set(graph.name_matches.map((item) => item.keyword))].map(
            (keyword) => {
              const matches = graph.name_matches.filter(
                (item) => item.keyword === keyword,
              );
              return (
                <tr key={keyword}>
                  <td>{keyword}</td>
                  <td>{matches.length}</td>
                  <td>{new Set(matches.map((item) => item.entity_id)).size}</td>
                </tr>
              );
            },
          )}
        </tbody>
      </Table>
    </section>
  );
}
