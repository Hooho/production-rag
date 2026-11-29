import type {
  GraphRetrievalTable,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../types/api/graphRetrievalTypes";

export const CHUNK_TABLES = {
  entity: "图 · 实体（来自 ④）",
  relation: "图 · 关系（来自 ⑤）",
};

// 两张表的分片合并去重：同一片在两张表里都出现过，取更高的分、合并两条表里的关系，
// 名次按分重排（和后端 chunk_table 一样，分取这一片对应关系里最高的那条）。
export function mergeChunkTables(tables: GraphTrace["tables"]) {
  if (tables.unified)
    return tables.unified
      .filter((row) => row.kept !== false)
      .sort((a, b) => b.score - a.score);
  const merged = new Map<string, GraphRetrievalTable>();
  for (const table of [tables.entity ?? [], tables.relation ?? []]) {
    for (const row of table) {
      // 不在当前文档版本的分片没有进过来源，不算进合计。
      if (row.kept === false) continue;
      const previous = merged.get(row.chunk_id);
      if (!previous) {
        merged.set(row.chunk_id, {
          ...row,
          relation_ids: [...row.relation_ids],
        });
        continue;
      }
      previous.score = Math.max(previous.score, row.score);
      for (const id of row.relation_ids)
        if (!previous.relation_ids.includes(id)) previous.relation_ids.push(id);
    }
  }
  return [...merged.values()]
    .sort((a, b) => b.score - a.score)
    .map((row, index) => ({ ...row, rank: index + 1 }));
}
