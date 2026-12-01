import type { RetrievalContribution } from "../../../types/api/retrievalTypes";

// RRF 的算式：每张排名表贡献 1 / (k + 名次)，k 是平滑常数（默认 60）。
// 数字按召回方式着色，和「各路名次」里的标签一一对应，看得出来这一分是哪一路给的。
// 融合方式选「每路只取最好名次」时，同一路只算名次最好的那次。
export function rrfTerms(
  contributions: RetrievalContribution[],
  fusion?: string,
): RetrievalContribution[] {
  if (fusion !== "best") return contributions;
  const best = new Map<string, RetrievalContribution>();
  for (const contribution of contributions) {
    const current = best.get(contribution.method);
    if (!current || contribution.rank < current.rank)
      best.set(contribution.method, contribution);
  }
  return [...best.values()];
}
