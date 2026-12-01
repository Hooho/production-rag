export type ChunkItem = {
  key: string;
  id: string;
  chunkId?: string | null;
  position?: number | null;
  parts?: string[];
  evidenceParts?: Set<string>;
  fresh?: boolean;
  snapshotNote?: string;
  title: string | null;
  heading: string | null;
  text: string;
  relevance?: number | null;
  low?: boolean;
  hit: boolean;
};

// 父块扩展：检索命中的是一片，父块扩展会把同一父块里相邻的几片一起拼进来交给模型。
// 拼进来的那几片标成「扩展」（虚线框），方便看出计分项是检索直接命中的，还是靠扩展带进来的。
export function extendedParts(item: ChunkItem) {
  return (item.parts ?? []).filter((chunkId) => chunkId !== item.chunkId);
}
