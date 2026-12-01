import { TracePager } from "../TracePager/TracePager";
import { PAGE_SIZE } from "../../constants";
import { useState } from "react";
import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import { type ChunkInfo, type Dim, type RelationRow } from "../../traceTypes";
import { relationHaystack } from "../../detailFilters";
import { useDetailList } from "../../useDetailList";
import { DetailFilters } from "../DetailFilters/DetailFilters";
import { RelationTable } from "../RelationTable/RelationTable";

export function RelationsDetail({
  trace,
  rows,
  dims,
  detail,
  more,
  first,
  firstValue,
  chunks,
  extra,
  scoreHint,
  scoreMode,
  onEntity,
}: {
  trace?: GraphTrace;
  rows: RelationRow[];
  dims: Dim<RelationRow>[];
  detail: {
    dim?: string;
    value?: string;
    stage?: "candidates" | "pool" | "eligible" | "kept";
  };
  more?: number;
  first: string;
  firstValue: (row: RelationRow) => string;
  chunks: Map<string, ChunkInfo>;
  extra?: (row: RelationRow) => string | undefined;
  scoreHint?: string;
  scoreMode?: "fusion" | "rerank";
  onEntity?: (entityId: string, documentId: string) => void;
}) {
  const early = scoreMode !== "rerank";
  const [source, setSource] = useState("all");
  const sourceMatch = (row: RelationRow, value: string) => {
    const origins = row.origins ?? [];
    const global = origins.includes("global");
    const entity = origins.some((origin) => origin !== "global");
    return (
      value === "all" ||
      (value === "entity" && entity && !global) ||
      (value === "global" && global && !entity) ||
      (value === "both" && entity && global)
    );
  };
  const visibleRows = rows
    .filter((row) => sourceMatch(row, source))
    .map((row) =>
      early
        ? {
            ...row,
            kept: true,
            reason: null,
            rerank_score: undefined,
            rerank_rank: undefined,
            fusion_score: scoreMode
              ? row.fusion_score
              : (row.recall_fusion_score ?? row.fusion_score),
            fusion_rank: scoreMode
              ? row.fusion_rank
              : (row.recall_fusion_rank ?? row.fusion_rank),
            selection: detail.stage === "pool" ? row.selection : undefined,
            score:
              (scoreMode ? row.fusion_score : row.recall_fusion_score) ??
              row.fusion_score ??
              row.score,
            sort_score:
              (scoreMode ? row.fusion_score : row.recall_fusion_score) ??
              row.fusion_score ??
              row.score ??
              0,
          }
        : row,
    );
  const list = useDetailList(
    visibleRows.map((row) => ({
      ...row,
      sort_score: row.sort_score ?? row.rerank_score ?? row.score ?? 0,
    })),
    early || detail.stage === "eligible"
      ? dims.filter((dim) => dim.key !== "result")
      : dims,
    detail.dim,
    detail.value,
    (row) => relationHaystack(row, firstValue(row)),
    (row) => ({ chunkId: row.chunk_id, relationId: row.relation_id }),
  );
  return (
    <>
      <DetailFilters
        sourceFilter={
          (detail.stage || scoreMode) && (
            <div
              className="grt-source-filter"
              role="group"
              aria-label="召回来源"
            >
              {[
                ["all", "全部"],
                ["entity", "只有实体"],
                ["global", "只有全局"],
                ["both", "两路都有"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="secondary-button button-sm"
                  aria-pressed={source === value}
                  onClick={() => {
                    setSource(value);
                    list.setPage(1);
                  }}
                >
                  {label} {rows.filter((row) => sourceMatch(row, value)).length}
                </button>
              ))}
            </div>
          )
        }
        list={list}
        more={more}
        placeholder="搜实体、关系描述或原文"
      />
      <RelationTable
        early={early || detail.stage === "eligible"}
        poolStage={detail.stage === "pool"}
        startIndex={(list.page - 1) * PAGE_SIZE}
        trace={trace}
        rows={list.rows}
        first={first}
        firstValue={firstValue}
        chunks={chunks}
        extra={extra}
        scoreHint={scoreHint}
        scoreMode={early ? "fusion" : scoreMode}
        query={list.query}
        onEntity={onEntity}
      />
      <TracePager page={list.page} total={list.total} onPage={list.setPage} />
    </>
  );
}
