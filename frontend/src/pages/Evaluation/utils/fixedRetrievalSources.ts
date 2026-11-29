import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { ChunkItem } from "./retrievalChunkItem";

export function fixedRetrievalSources(question: EvalQuestion) {
  // 计分项所在的分片（Agent 记的所在分块，或固定流程命中的分片）；来源是父块，父块里任何一片含计分项都算命中。
  const evidenceChunks = new Set<string>();
  for (const item of question.agent?.evidence ?? [])
    for (const chunkId of item.chunk_ids ?? []) evidenceChunks.add(chunkId);
  for (const item of [
    ...(question.evidence ?? []),
    ...(question.retry?.evidence ?? []),
  ])
    if (item.chunk_id) evidenceChunks.add(item.chunk_id);
  const hitSources = new Set(
    (question.evidence ?? [])
      .filter((item) => item.status === "returned")
      .map((item) => item.source_id),
  );
  const items: ChunkItem[] = (question.sources ?? []).map((source) => {
    const extra = source as {
      chunk_id?: string;
      position?: number | null;
      parent_chunk_ids?: string[];
    };
    const parts =
      extra.parent_chunk_ids ?? (extra.chunk_id ? [extra.chunk_id] : []);
    return {
      key: source.id,
      id: source.id,
      chunkId: extra.chunk_id ?? null,
      position: extra.position ?? null,
      parts,
      title: source.title,
      heading: source.heading ?? null,
      text: source.text,
      relevance: source.relevance,
      evidenceParts: new Set(
        parts.filter((chunkId) => evidenceChunks.has(chunkId)),
      ),
      hit:
        hitSources.has(source.id) ||
        parts.some((chunkId) => evidenceChunks.has(chunkId)),
    };
  });
  // 补充检索的来源：父块里任何一片含计分项都算命中。
  const retry = question.retry;
  const retryItems: ChunkItem[] = (retry?.sources ?? []).map((source) => {
    const parts =
      source.parent_chunk_ids ?? (source.chunk_id ? [source.chunk_id] : []);
    return {
      key: `retry-${source.id}`,
      id: source.id,
      chunkId: source.chunk_id ?? null,
      position: source.position ?? null,
      parts,
      title: source.title,
      heading: source.heading ?? null,
      text: source.text,
      relevance: source.relevance,
      evidenceParts: new Set(
        parts.filter((chunkId) => evidenceChunks.has(chunkId)),
      ),
      hit: parts.some((chunkId) => evidenceChunks.has(chunkId)),
    };
  });
  return { items, retryItems };
}
