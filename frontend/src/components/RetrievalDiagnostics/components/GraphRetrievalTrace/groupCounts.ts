export type CountGroup = {
  key: string;
  total: number;
  kept: number;
  score: number;
  // 留下的项里，按第二个维度（实体、关系类型）各有几条
  distinct: Map<string, number>;
};

// 按第一个维度分组计数（保持第一次出现的顺序）。
export function groupCounts<
  T extends { kept: boolean; score?: number | null; rerank_score?: number },
>(
  items: T[],
  key: (item: T) => string,
  distinct: (item: T) => string,
): CountGroup[] {
  const groups = new Map<string, CountGroup>();
  for (const item of items) {
    const name = key(item) || "—";
    const group = groups.get(name) ?? {
      key: name,
      total: 0,
      kept: 0,
      score: -Infinity,
      distinct: new Map(),
    };
    group.total += 1;
    group.score = Math.max(
      group.score,
      item.rerank_score ?? item.score ?? -Infinity,
    );
    if (item.kept) {
      group.kept += 1;
      const value = distinct(item) || "—";
      group.distinct.set(value, (group.distinct.get(value) ?? 0) + 1);
    }
    groups.set(name, group);
  }
  return [...groups.values()].sort((a, b) => b.score - a.score);
}
