// 分片 ID 是「版本 id:序号」（app/storage.py），版本 id 是 36 位 uuid，同一版本的所有分片前缀完全一样，
// 截前几位会让不同分片显示成同一个 ID。这里只显示序号段，完整 ID 放在 title 中供悬停查看。
export function shortChunkId(chunkId: string) {
  const index = chunkId.match(/:(\d+)$/)?.[1];
  return index === undefined ? chunkId : `第 ${Number(index) + 1} 片`;
}
