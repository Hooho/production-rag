import { TracePager } from "../TracePager/TracePager";
import { useMemo, useState } from "react";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTable,
} from "../../../../../../types/api/graphRetrievalTypes";
import { chunkHaystack } from "../../detailFilters";
import { useDetailList } from "../../useDetailList";
import { DetailFilters } from "../DetailFilters/DetailFilters";
import { ChunkTable } from "../ChunkTable/ChunkTable";

export function ChunksDetail({
  rows,
  relations,
}: {
  rows: GraphRetrievalTable[];
  relations: Map<string, GraphRetrievalRelation>;
}) {
  const [result, setResult] = useState("all");
  const items = useMemo(
    () =>
      rows
        .filter(
          (row) =>
            result === "all" || (row.delivery_status ?? "unknown") === result,
        )
        .map((row) => ({ ...row, kept: row.kept !== false })),
    [rows, result],
  );
  const list = useDetailList(
    items,
    [],
    undefined,
    undefined,
    (row) => chunkHaystack(row, relations),
    (row) => ({ chunkId: row.chunk_id, text: row.text }),
  );
  return (
    <>
      <p className="grt-hint">
        共 {rows.length} 片 · 已交给模型{" "}
        {rows.filter((row) => row.delivery_status === "returned").length} 片 ·
        已过滤 {rows.filter((row) => row.delivery_status === "filtered").length}{" "}
        片 · 未记录 {rows.filter((row) => !row.delivery_status).length} 片
      </p>
      <select
        aria-label="分片交付结果"
        value={result}
        onChange={(event) => setResult(event.target.value)}
      >
        <option value="all">全部</option>
        <option value="returned">已交给模型</option>
        <option value="filtered">已过滤</option>
        <option value="unknown">未记录</option>
      </select>
      <DetailFilters list={list} placeholder="搜标题或分片正文" />
      <ChunkTable rows={list.rows} relations={relations} query={list.query} />
      <TracePager page={list.page} total={list.total} onPage={list.setPage} />
    </>
  );
}
