import { Tag } from "../../../../../Tag/Tag";
import { EvalEvidenceAnnotation } from "../../../../../EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import Table from "../../../../../Table/Table";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTable,
} from "../../../../../../types/api/graphRetrievalTypes";
import { ChunkOriginalText } from "../../../../../ChunkOriginalText/ChunkOriginalText";
import { InfoPopover } from "../../../../../InfoPopover/InfoPopover";
import { SearchText } from "../../../../../SearchText/SearchText";
import { score, chunkNumber, categoryStyle } from "../../formatTrace";

export function ChunkTable({
  rows,
  relations,
  query,
}: {
  rows: GraphRetrievalTable[];
  relations: Map<string, GraphRetrievalRelation>;
  query?: string;
}) {
  return (
    <div className="diag-table-wrap">
      {rows.length === 0 ? (
        <p className="grt-empty">
          {query ? `没有匹配「${query}」的分片` : "没有分片"}
        </p>
      ) : (
        <Table className="diag-table grt-table">
          <thead>
            <tr>
              <th>名次</th>
              <th>分片</th>
              <th>来自哪些关系</th>
              <th title="关联关系排名的倒数，取最高值；不是原文相关度评分">
                关系优先级
              </th>
              <th>结果</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const piece = chunkNumber(row.chunk_id);
              const pieceNode = piece ? (
                <small className="grt-secondary">第 {piece} 片</small>
              ) : null;
              const titleNode = (
                <span className="diag-title">
                  {row.title ? (
                    <SearchText text={row.title} query={query ?? ""} />
                  ) : (
                    <SearchText text={row.chunk_id} query={query ?? ""} />
                  )}
                </span>
              );
              const originalButton =
                row.kept === false || !row.text ? null : (
                  <InfoPopover
                    title={row.title}
                    content={() => {
                      const linked = row.relation_ids
                        .map((id) => relations.get(id))
                        .filter(
                          (item): item is GraphRetrievalRelation => !!item,
                        );
                      return (
                        <ChunkOriginalText
                          text={row.text ?? ""}
                          groups={[
                            {
                              kind: "evidence",
                              texts: linked.flatMap((item) =>
                                (item.evidence ?? "").split("||"),
                              ),
                            },
                            {
                              kind: "entity",
                              texts: linked.flatMap((item) => [
                                item.source,
                                item.target,
                              ]),
                            },
                          ]}
                        />
                      );
                    }}
                  >
                    <button type="button" className="link-button button-sm">
                      原文
                    </button>
                  </InfoPopover>
                );
              return (
                <tr
                  key={row.chunk_id}
                  className={row.kept === false ? "is-dropped" : ""}
                >
                  <td className="num">{row.kept === false ? "—" : row.rank}</td>
                  <td>
                    <EvalEvidenceAnnotation
                      chunkId={row.chunk_id}
                      text={row.text}
                    />
                    {/* 分片文字和「原文」按钮并排：按钮跟在内容末尾，不单独占一行。 */}
                    <span className="grt-chunk-body">
                      {row.heading ? (
                        <>
                          <span className="grt-chunk-line">
                            {pieceNode}
                            {titleNode}
                          </span>
                          <span className="grt-chunk-line">
                            <small>
                              <SearchText
                                text={row.heading}
                                query={query ?? ""}
                              />
                            </small>
                            {originalButton}
                          </span>
                        </>
                      ) : (
                        <span className="grt-chunk-line">
                          {pieceNode}
                          {titleNode}
                          {originalButton}
                        </span>
                      )}
                    </span>
                    {row.kept === false ? (
                      <span className="grt-dropped">
                        ✕ <SearchText text={row.reason} query={query ?? ""} />
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <ul className="grt-linked">
                      {row.relation_ids.map((id) => {
                        const relation = relations.get(id);
                        return (
                          <li key={id}>
                            {relation ? (
                              <span className="grt-rel-line">
                                <SearchText
                                  text={relation.source}
                                  query={query ?? ""}
                                />
                                <span className="grt-arrow">→</span>
                                <small
                                  className="grt-category is-hue"
                                  style={categoryStyle(relation.category)}
                                >
                                  <SearchText
                                    text={relation.category}
                                    query={query ?? ""}
                                  />
                                </small>
                                <span className="grt-arrow">→</span>
                                <SearchText
                                  text={relation.target}
                                  query={query ?? ""}
                                />
                                {relation.origins?.length ? (
                                  <small className="grt-secondary">
                                    来源：
                                    <SearchText
                                      text={relation.origins
                                        .map((origin) =>
                                          origin === "global"
                                            ? "全局关系"
                                            : origin ===
                                                relation.source_entity_id
                                              ? (relation.source_entity ??
                                                relation.source)
                                              : origin ===
                                                  relation.target_entity_id
                                                ? (relation.target_entity ??
                                                  relation.target)
                                                : "实体一跳",
                                        )
                                        .join("、")}
                                      query={query ?? ""}
                                    />
                                  </small>
                                ) : null}
                              </span>
                            ) : (
                              id
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </td>
                  <td className="num">{score(row.score)}</td>
                  <td>
                    <Tag
                      tone={
                        row.delivery_status === "returned"
                          ? "success"
                          : "neutral"
                      }
                    >
                      {row.delivery_status === "returned"
                        ? "已交给模型"
                        : row.delivery_status === "filtered"
                          ? "已过滤"
                          : "未记录"}
                    </Tag>
                    {row.delivery_reason && (
                      <small className="grt-secondary">
                        {row.delivery_reason}
                      </small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}
