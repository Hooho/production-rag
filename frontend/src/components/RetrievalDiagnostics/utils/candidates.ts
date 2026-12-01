import type {
  RetrievalCandidate,
  RetrievalDiagnosticsData,
} from "../../../types/api/retrievalTypes";

// 候选池：进池的分片（status 不是 not_in_pool），按 RRF 名次排。
// 后端把候选按去向排的，这里要按 RRF 名次重排。
export function poolCandidates(data: RetrievalDiagnosticsData) {
  return (data.candidates ?? [])
    .filter((item) => item.status !== "not_in_pool")
    .sort((a, b) => a.rrf_rank - b.rrf_rank);
}

// 一条来源可能包含多片（父子分块扩展）：第一片是来源本身，相邻的命中并进来共用同一个来源编号。
// 后端给并进来的片标了 merged（app/tools/search.py 里 build_diagnostics）；旧记录没有这个标记，按同来源的顺序判断。
// owners 是每条来源一行（来源编号去重后的代表片），merged 是并进来的那些片。
export function splitReturned(candidates: RetrievalCandidate[]) {
  const groups = new Map<string, RetrievalCandidate[]>();
  for (const item of candidates) {
    if (item.status !== "returned" || !item.source_id) continue;
    const list = groups.get(item.source_id);
    if (list) list.push(item);
    else groups.set(item.source_id, [item]);
  }
  const owners: RetrievalCandidate[] = [];
  const merged = new Set<string>();
  for (const list of groups.values()) {
    owners.push(list[0]);
    for (const item of list) {
      if (item.merged || item !== list[0]) merged.add(item.chunk_id);
    }
  }
  return { owners, merged };
}

// 最终交给回答模型的分片：一条来源一行，按重排名次排。
export function returnedCandidates(data: RetrievalDiagnosticsData) {
  return splitReturned(data.candidates ?? []).owners.sort(
    (a, b) => (a.rerank_rank ?? 0) - (b.rerank_rank ?? 0),
  );
}

// 候选池两批各多少：按 RRF 名次进的，和只被图找到、按图的名次进的（旧记录：靠图检索名额补进来的）。
export function poolBreakdownText(pool: RetrievalCandidate[]) {
  const graph = pool.filter((item) => item.pool_via === "graph").length;
  const quota = pool.filter((item) => item.graph_quota).length;
  const rrf = pool.length - graph - quota;
  if (graph) return `RRF 前 ${rrf} 个 + 只有图找到的 ${graph} 个`;
  return quota
    ? `RRF 前 ${rrf} 个 + 图检索名额 ${quota} 个`
    : `RRF 前 ${rrf} 个`;
}

// 不是按 RRF 名次进重排的：只被图找到、按图名次进的，或旧记录里靠图检索名额补进来的。
export function enteredByGraph(item: RetrievalCandidate) {
  return item.pool_via === "graph" || Boolean(item.graph_quota);
}

// 文本检索的检索词（按出现顺序）：多个检索词时用 Q1、Q2 标注每条召回贡献来自哪个。
// 图检索的两张表不按检索词分，不算进去。
export function textQueries(data: RetrievalDiagnosticsData) {
  const queries: string[] = [];
  for (const list of data.lists ?? [])
    if (list.method !== "graph" && !queries.includes(list.query))
      queries.push(list.query);
  return queries;
}
