import { extendedParts, type ChunkItem } from "../../utils/retrievalChunkItem";

export function groupDeliveredChunks(items: ChunkItem[], lists: string[][]) {
  type Row = {
    chunkId: string | null;
    position?: number | null;
    sources: ChunkItem[];
    hits: number[];
  };
  const groups = new Map<string, Map<string, Row>>();
  const chunks = new Set<string>();
  for (const item of items) {
    const rows = groups.get(item.id) ?? new Map<string, Row>();
    for (const chunkId of item.parts?.length
      ? item.parts
      : [item.chunkId ?? null]) {
      const key = chunkId ?? item.key;
      chunks.add(key);
      const row = rows.get(key) ?? {
        chunkId,
        position: chunkId === item.chunkId ? item.position : null,
        sources: [],
        hits: lists.flatMap((ids, index) =>
          chunkId && ids.includes(chunkId) ? [index] : [],
        ),
      };
      if (!row.sources.some((source) => source.key === item.key))
        row.sources.push(item);
      rows.set(key, row);
    }
    groups.set(item.id, rows);
  }
  const directChunks = new Set(
    items
      .filter((item) => !item.key.startsWith("context-"))
      .map((item) => item.chunkId)
      .filter(Boolean),
  );
  const expandedChunks = new Set(
    items
      .filter((item) => !item.key.startsWith("context-"))
      .flatMap(extendedParts)
      .filter((id) => !directChunks.has(id)),
  );
  return { groups, chunks, expandedChunks };
}
