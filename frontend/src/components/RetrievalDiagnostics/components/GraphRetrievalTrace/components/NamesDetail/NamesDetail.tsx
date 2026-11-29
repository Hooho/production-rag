import { TracePager } from "../TracePager/TracePager";
import { Tag } from "../../../../../Tag/Tag";
import Table from "../../../../../Table/Table";
import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import { SearchText } from "../../../../../SearchText/SearchText";
import { score } from "../../formatTrace";
import { NAME_DIMS, nameHaystack } from "../../detailFilters";
import { useDetailList } from "../../useDetailList";
import { Result } from "../Result/Result";
import { DetailFilters } from "../DetailFilters/DetailFilters";

export function NamesDetail({
  graph,
  detail,
  onEntity,
  filtering,
}: {
  graph: GraphTrace;
  filtering: boolean;
  detail: { dim?: string; value?: string };
  onEntity?: (entityId: string, documentId: string) => void;
}) {
  const list = useDetailList(
    filtering
      ? graph.name_matches
      : graph.name_matches.map((match) => ({
          ...match,
          kept: true,
          reason: null,
          score: match.keyword_score ?? 0,
        })),
    filtering ? NAME_DIMS : NAME_DIMS.filter((dim) => dim.key !== "result"),
    detail.dim,
    detail.value,
    nameHaystack,
  );
  return (
    <>
      <DetailFilters
        list={list}
        more={graph.dropped_more?.names}
        placeholder="搜关键词、名字或出处"
      />
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table grt-table"
      >
        <thead>
          <tr>
            <th>具体关键词</th>
            <th>匹配到的名字</th>
            <th>算向量用的文字</th>
            <th>出自</th>
            <th>匹配方式</th>
            <th>归到实体</th>
            {filtering && <th>结果</th>}
          </tr>
        </thead>
        <tbody>
          {list.rows.map((match, index) => (
            <tr
              key={`${match.keyword}-${match.entity_id}-${match.name}-${index}`}
              className={!filtering || match.kept ? "" : "is-dropped"}
            >
              <td>
                <SearchText text={match.keyword} query={list.query} />
              </td>
              <td>
                {/* 匹配到的名字点开看实体详情，和图谱里点实体一样。 */}
                {onEntity && match.entity_id ? (
                  <button
                    type="button"
                    className="link-button button-sm"
                    title={`看实体「${match.entity_name ?? match.name}」的详情`}
                    onClick={() => onEntity(match.entity_id, match.document_id)}
                  >
                    <SearchText text={match.name} query={list.query} />
                  </button>
                ) : (
                  <SearchText text={match.name} query={list.query} />
                )}
              </td>
              <td>
                {/* 名字向量是用这段文字算的：名字（类型）：描述1；描述2 */}
                <span
                  className="grt-vector-text"
                  title={match.vector_text ?? ""}
                >
                  {match.vector_text ? (
                    <SearchText text={match.vector_text} query={list.query} />
                  ) : (
                    "—"
                  )}
                </span>
              </td>
              <td>
                {match.title ? (
                  <SearchText text={match.title} query={list.query} />
                ) : (
                  "—"
                )}
                {match.version_number ? (
                  <em className="grt-v">
                    图 v
                    <SearchText
                      text={String(match.version_number)}
                      query={list.query}
                    />
                  </em>
                ) : null}
              </td>
              <td className="num">
                <Tag size="sm" hue={match.match === "vector" ? 220 : 30}>
                  {match.match === "vector" ? "向量匹配" : "字面匹配"}
                </Tag>
                <small>
                  {match.match === "exact"
                    ? "字面相同 · "
                    : match.match === "contains"
                      ? "字面包含 · "
                      : ""}
                  {filtering && graph.name_score_query
                    ? "完整问题相似度 "
                    : "向量相似度 "}
                  {(filtering ? match.score : match.keyword_score) == null ? (
                    "未记录"
                  ) : (
                    <SearchText text={score(match.score)} query={list.query} />
                  )}
                </small>
                {filtering && graph.name_score_query && (
                  <small>
                    {match.baseline
                      ? "基准"
                      : match.gap == null
                        ? "无分数，未参与消歧"
                        : match.gap < 0
                          ? `比基准高 ${Math.abs(match.gap).toFixed(2)}`
                          : `比基准低 ${match.gap.toFixed(2)}`}
                  </small>
                )}
              </td>
              <td>
                {match.entity_name ? (
                  <SearchText text={match.entity_name} query={list.query} />
                ) : (
                  "—"
                )}
                {match.entity_type ? (
                  <small>（{match.entity_type}）</small>
                ) : null}
              </td>
              {filtering && (
                <td>
                  <Result
                    kept={match.kept}
                    reason={match.reason}
                    query={list.query}
                  />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      <TracePager page={list.page} total={list.total} onPage={list.setPage} />
    </>
  );
}
