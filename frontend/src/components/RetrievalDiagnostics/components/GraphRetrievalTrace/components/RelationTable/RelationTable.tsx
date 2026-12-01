import Table from "../../../../../Table/Table";
import { type CSSProperties } from "react";
import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import { SearchText } from "../../../../../SearchText/SearchText";
import { score } from "../../formatTrace";
import { type ChunkInfo, type RelationRow } from "../../traceTypes";
import { OriginalButton } from "../OriginalButton/OriginalButton";
import { RelationText } from "../RelationText/RelationText";
import { Result } from "../Result/Result";
import { Origin } from "../Origin/Origin";

export function RelationTable({
  early = false,
  poolStage = false,
  trace,
  startIndex = 0,
  rows,
  first,
  firstValue,
  chunks,
  extra,
  scoreHint,
  scoreMode,
  query,
  onEntity,
}: {
  early?: boolean;
  poolStage?: boolean;
  trace?: GraphTrace;
  startIndex?: number;
  rows: RelationRow[];
  first: string;
  firstValue: (row: RelationRow) => string;
  chunks: Map<string, ChunkInfo>;
  extra?: (row: RelationRow) => string | undefined;
  // 这一列的分数是哪两个东西算出来的（问题 × 关系 / 关键词 × 关系），说清楚免得看不懂。
  scoreHint?: string;
  scoreMode?: "fusion" | "rerank";
  query?: string;
  onEntity?: (entityId: string, documentId: string) => void;
}) {
  if (rows.length === 0)
    return (
      <p className="grt-empty">
        {query ? `没有匹配「${query}」的关系` : "没有找到关系"}
      </p>
    );
  return (
    <>
      {scoreHint && <p className="grt-hint">{scoreHint}</p>}
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table grt-table"
      >
        <thead>
          <tr>
            <th>序号</th>
            <th>{first}</th>
            <th>关系</th>
            <th>
              {scoreMode
                ? scoreMode === "fusion"
                  ? "融合分数"
                  : "重排分数"
                : rows.some((row) => row.fusion_rank !== undefined)
                  ? "检索与重排名次"
                  : "关系相似度"}
            </th>
            <th>出处</th>
            {!early && <th>结果</th>}
            {early && poolStage && <th>选择依据</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={`${row.relation_id}-${index}`}
              className={row.kept ? "" : "is-dropped"}
            >
              <td className="num">{startIndex + index + 1}</td>
              <td>
                <SearchText text={firstValue(row)} query={query ?? ""} />
              </td>
              <td>
                <RelationText
                  relation={row}
                  onEntity={onEntity}
                  query={query}
                />
              </td>
              <td className="num">
                {scoreMode === "fusion" ? (
                  <>
                    {row.fusion_score?.toFixed(6) ?? "—"}
                    <small className="grt-score-ranks">
                      向量排名 {row.vector_rank ?? "—"}
                    </small>
                    <small className="grt-score-ranks">
                      关键词排名 {row.keyword_rank ?? "—"}
                    </small>
                  </>
                ) : scoreMode === "rerank" ? (
                  <>
                    {row.rerank_score?.toFixed(4) ?? "—"}
                    <small className="grt-score-ranks">
                      融合排名 {row.fusion_rank ?? "—"}
                    </small>
                  </>
                ) : row.fusion_rank !== undefined ? (
                  <>
                    <div className="grt-score-vector">
                      向量 {row.vector_rank ?? "—"} / {score(row.vector_score)}
                    </div>
                    <div className="grt-score-keyword">
                      关键词 {row.keyword_rank ?? "—"} /{" "}
                      {score(row.keyword_score)}
                    </div>
                    <div className="grt-score-fusion">
                      融合 {row.fusion_rank} /{" "}
                      {row.fusion_score?.toFixed(6) ?? "—"}{" "}
                      {row.selection ? (
                        <span
                          className="grt-category is-hue"
                          style={
                            {
                              "--tag-h": row.selection.includes("保底")
                                ? 145
                                : 275,
                            } as CSSProperties
                          }
                        >
                          {row.selection}
                        </span>
                      ) : null}
                    </div>
                    <div className="grt-score-rerank">
                      重排 {row.rerank_rank ?? "—"} / {score(row.rerank_score)}
                    </div>
                  </>
                ) : (
                  score(row.score)
                )}
              </td>
              <td>
                <Origin relation={row} query={query} />
                <OriginalButton
                  relation={row}
                  chunk={chunks.get(row.chunk_id)}
                />
              </td>
              {!early && (
                <td>
                  <Result
                    kept={row.kept}
                    reason={row.reason}
                    extra={extra?.(row)}
                    row={row}
                    trace={trace}
                    query={query}
                  />
                </td>
              )}
              {early && poolStage && <td>{row.selection ?? "未记录"}</td>}
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
