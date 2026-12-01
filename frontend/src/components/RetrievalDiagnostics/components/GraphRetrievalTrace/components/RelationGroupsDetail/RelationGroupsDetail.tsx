import { TracePager } from "../TracePager/TracePager";
import { PAGE_SIZE } from "../../constants";
import {
  EvalEvidenceFilter,
  useEvalEvidenceFilter,
} from "../../../../../EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import Table from "../../../../../Table/Table";
import { useState } from "react";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../../../types/api/graphRetrievalTypes";
import { score } from "../../formatTrace";
import { type ChunkInfo } from "../../traceTypes";
import { OriginalButton } from "../OriginalButton/OriginalButton";
import { RelationText } from "../RelationText/RelationText";
import { Result } from "../Result/Result";
import { Origin } from "../Origin/Origin";

export function RelationGroupsDetail({
  graph,
  chunks,
}: {
  graph: GraphTrace;
  chunks: Map<string, ChunkInfo>;
}) {
  const [page, setPage] = useState(1);
  const groups = new Map<string, GraphRetrievalRelation[]>();
  const evidenceFilter = useEvalEvidenceFilter(
    (graph.relation_candidates ?? []).filter((row) => !!row.group_key),
    (row) => ({ chunkId: row.chunk_id, relationId: row.relation_id }),
  );
  for (const row of [...evidenceFilter.rows].sort(
    (a, b) => (a.selection_rank ?? Infinity) - (b.selection_rank ?? Infinity),
  )) {
    if (!row.group_key) continue;
    const key = JSON.stringify(row.group_key);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const rows = [...groups.entries()];
  return (
    <>
      <p>
        共 {rows.length} 组，每组一行；组内列出符合筛选条件的关系及入选结果。
      </p>
      <EvalEvidenceFilter filter={evidenceFilter} onChange={() => setPage(1)} />
      <Table className="grt-groups-table">
        <thead>
          <tr>
            <th>实体关系组</th>
            <th>入选 / 总数</th>
            <th>关系明细</th>
          </tr>
        </thead>
        <tbody>
          {rows
            .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
            .map(([key, group]) => (
              <tr key={key}>
                <td>
                  {group[0].source_entity ?? group[0].source} →{" "}
                  {group[0].category} →{" "}
                  {group[0].target_entity ?? group[0].target}
                </td>
                <td>
                  {group.filter((row) => row.kept).length} / {group.length}
                </td>
                <td>
                  <Table
                    className="diag-table grt-table grt-group-inner"
                    size="compact"
                  >
                    <thead>
                      <tr>
                        <th>关系</th>
                        <th>重排分数</th>
                        <th>出处</th>
                        <th>结果</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.map((row) => (
                        <tr
                          key={row.relation_id}
                          className={row.kept ? "" : "is-dropped"}
                        >
                          <td>
                            <RelationText relation={row} />
                          </td>
                          <td>{score(row.rerank_score)}</td>
                          <td>
                            <Origin relation={row} />
                            <OriginalButton
                              relation={row}
                              chunk={chunks.get(row.chunk_id)}
                            />
                          </td>
                          <td>
                            <Result
                              row={row}
                              trace={graph}
                              kept={row.kept}
                              reason={row.reason}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </td>
              </tr>
            ))}
        </tbody>
      </Table>
      <TracePager page={page} total={rows.length} onPage={setPage} />
    </>
  );
}
