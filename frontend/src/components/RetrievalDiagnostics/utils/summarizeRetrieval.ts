import type {
  RetrievalCandidate,
  RetrievalDiagnosticsData,
} from "../../../types/api/retrievalTypes";
import { formatNumber } from "../../../utils/formatNumber";
import { METHOD_LABELS } from "../constants";
import {
  poolCandidates,
  poolBreakdownText,
  returnedCandidates,
  splitReturned,
} from "./candidates";

export function summarizeRetrieval(data: RetrievalDiagnosticsData) {
  const { config } = data;
  const lists = data.lists ?? [];
  const candidates = data.candidates ?? [];
  let totalHits = 0;
  const hitsByMethod: Record<string, number> = {};
  for (const list of lists) {
    totalHits += list.hits.length;
    hitsByMethod[list.method] =
      (hitsByMethod[list.method] ?? 0) + list.hits.length;
  }
  let pooled = 0;
  let passed = 0;
  let filtered = 0;
  let beyondLimit = 0;
  let graphOnly = 0;
  let graphOnlyOutOfPool = 0;
  // 被哪几路找到：按召回方式的组合分组，融合那一段用。分组里的分片可以点开看具体是哪些。
  const combos = new Map<string, RetrievalCandidate[]>();
  for (const item of candidates) {
    if (item.status !== "not_in_pool") pooled += 1;
    if (
      item.status === "returned" ||
      item.status === "beyond_limit" ||
      item.status === "beyond_budget"
    )
      passed += 1;
    if (item.status === "beyond_limit") beyondLimit += 1;
    if (item.status === "filtered_low_score") filtered += 1;
    const methods = ["dense", "keyword", "graph"].filter((method) =>
      item.retrieval_methods.includes(method),
    );
    const key = methods.join("+");
    const group = combos.get(key);
    if (group) group.push(item);
    else combos.set(key, [item]);
    if (key === "graph") {
      graphOnly += 1;
      if (item.status === "not_in_pool") graphOnlyOutOfPool += 1;
    }
  }
  // 交给重排的候选池分两份（app/tools/search.py）：其他路也找到的按 RRF 名次取前 rerank_candidates 个（pool_via = rrf），
  // 只被图找到的按图检索的名次取前 graph_pool_size 个（pool_via = graph）。旧记录是 RRF 前几个 + 图检索名额（graph_quota）。
  const rerankPool = poolCandidates(data);
  // 最终返回的分片：漏斗最后一步留下的那几片，按重排名次排。
  const returnedChunks = returnedCandidates(data);
  // 真正交给回答模型的来源数：并入父块的分片不单独成源，不能算成一条来源。
  const returned = returnedChunks.length;
  // 并入父块的分片数：内容已经在某条来源里，不单独成源，也不占返回名额。
  const mergedCount = splitReturned(candidates).merged.size;
  // 入口上写清楚这两批各多少，别让人以为池子就是 RRF 前几个。
  const poolBreakdown = poolBreakdownText(rerankPool);
  // 漏斗每一行表示"这一步之后剩下多少"，名称里直接写出关键参数（RRF 前几名、阈值、返回上限），
  // 右侧列出这一步淘汰了多少、为什么。
  const rerankedCount = config.reranked ? pooled : candidates.length;
  const passedCount = config.reranked ? passed : candidates.length;
  // 过了相关性阈值的那批分片：漏斗里「相关性 ≥ 阈值」这一行点开看的就是它们。
  const passedChunks = candidates
    .filter(
      (item) =>
        item.status === "returned" ||
        item.status === "beyond_limit" ||
        item.status === "beyond_budget",
    )
    .sort((a, b) => (a.rerank_rank ?? 0) - (b.rerank_rank ?? 0));
  const removed = (count: number, reason: string, none: string) =>
    count > 0 ? `去掉 ${count} 个${reason}` : none;
  const byMethodText = ["dense", "keyword", "graph"]
    .filter((method) => hitsByMethod[method] !== undefined)
    .map((method) => `${METHOD_LABELS[method]} ${hitsByMethod[method]}`)
    .join(" · ");
  // 只被图找到、按图的名次进重排的；旧记录是靠图检索名额补进来的。
  const graphPoolCount = candidates.filter(
    (item) => item.pool_via === "graph",
  ).length;
  const quotaCount = candidates.filter((item) => item.graph_quota).length;
  const graphPoolMode = config.graph_pool_size !== undefined;
  const funnel = [
    {
      label: "三路返回（含重复）",
      value: totalHits,
      dropped: byMethodText || `${lists.length} 张排名表合计`,
      hint: `${lists.length} 张排名表的分片总数（同一分片可被多张表找到）`,
    },
    {
      label: "去重后的分片",
      value: candidates.length,
      dropped: removed(totalHits - candidates.length, "重复", "没有重复"),
      hint: "按分片去重后参与 RRF 融合的候选数",
    },
    config.reranked
      ? {
          label: graphPoolMode
            ? graphPoolCount > 0
              ? `交给重排（RRF 前 ${config.rerank_candidates} + 只有图找到的 ${graphPoolCount}）`
              : `交给重排（RRF 前 ${config.rerank_candidates}）`
            : quotaCount > 0
              ? `交给重排（RRF 前 ${config.rerank_candidates} + 图检索名额 ${quotaCount}）`
              : `交给重排（RRF 前 ${config.rerank_candidates}）`,
          // 这一行的数字能点开：看交给重排的是哪些分片。
          kind: "pool",
          value: rerankedCount,
          dropped:
            removed(
              candidates.length - rerankedCount,
              "排名靠后",
              "全部交给重排",
            ) +
            (graphOnlyOutOfPool > 0
              ? graphPoolMode
                ? `（其中只有图找到、超过上限 ${config.graph_pool_size} 的 ${graphOnlyOutOfPool} 个）`
                : `（其中只有图找到的 ${graphOnlyOutOfPool} 个）`
              : ""),
          hint: graphPoolMode
            ? `其他路也找到的分片按 RRF 名次取前 ${config.rerank_candidates} 个；只被图找到的不比 RRF 名次，按图检索的名次取前 ${config.graph_pool_size} 个（这次 ${graphPoolCount} 个）。一起交给交叉编码器重新打分排序`
            : `RRF 前 ${config.rerank_candidates} 名交给交叉编码器重新打分排序` +
              (quotaCount > 0
                ? `；另按图排名表的名次补进 ${quotaCount} 个图检索带回的分片（图检索名额 ${config.graph_rerank_quota}）`
                : ""),
        }
      : {
          label: config.rerank_error ? "重排失败" : "未启用重排",
          value: rerankedCount,
          dropped: "按 RRF 排序",
          hint: config.rerank_error
            ? `重排失败：${config.rerank_error}`
            : "重排未启用，按 RRF 排序",
        },
    config.reranked && config.min_score !== null
      ? {
          label: `相关性 ≥ ${formatNumber(config.min_score, 2)}`,
          // 这一行的数字能点开：看过阈值的具体是哪些分片。
          kind: "passed",
          value: passedCount,
          dropped: removed(
            rerankedCount - passedCount,
            "相关性不足",
            "全部通过",
          ),
          hint: `重排相关概率低于 ${config.min_score} 的分片被过滤`,
        }
      : {
          label: "未做相关性过滤",
          value: passedCount,
          dropped: "未过滤",
          hint: config.rerank_error
            ? "重排失败，没有分数可用于相关性过滤"
            : "没有重排分数或未设置阈值，不做相关性过滤",
        },
    {
      label:
        config.source_selection_mode === "tokens"
          ? `最终返回（估算 token ${config.source_tokens_used ?? 0} / ${config.source_token_budget ?? 0}）`
          : `最终返回（上限 ${config.return_limit}）`,
      // 这一行的数字能点开：看最终交给回答模型的是哪些来源。
      kind: "returned",
      value: returned,
      // 过了阈值的分片里，超过上限的被排除，并入父块的不单独成源，两种都不在返回的来源里。
      dropped:
        [
          config.source_selection_mode === "tokens"
            ? `${config.source_budget_skipped ?? 0} 个分片因预算不足跳过，${config.source_expansion_skipped ?? 0} 次父块扩展未放入`
            : beyondLimit > 0
              ? `去掉 ${beyondLimit} 个超过上限`
              : "",
          mergedCount > 0 ? `去掉 ${mergedCount} 个并入父块` : "",
        ]
          .filter(Boolean)
          .join("，") || "没有分片被排除",
      hint:
        config.source_selection_mode === "tokens"
          ? config.source_allocation_policy === "relations_first_v1"
            ? `关系优先使用 ${config.source_graph_relation_tokens ?? 0} token，直接原文 ${config.source_direct_tokens ?? 0} token，父子扩展 ${config.source_expansion_tokens ?? 0} token；所有原文统一重排竞争余额。预算包含原文和图谱关系，不含对话与提示词。`
            : `图保底上限 ${config.source_graph_budget_reserved ?? 0} token，实际保底 ${config.source_graph_budget_used ?? 0} token（关系 ${config.source_graph_relation_count ?? 0} 条、分片 ${config.source_graph_budget_count ?? 0} 片）；其余公共竞争，原始命中合计估算 ${config.source_child_tokens ?? 0} token，剩余预算再补父子扩展；分片不截断。预算包含原文和图谱关系，不含对话与提示词。`
          : `最多返回 ${config.return_limit} 条来源；并入父块的分片不单独成源，也不占名额`,
    },
  ];

  return {
    totalHits,
    hitsByMethod,
    passed,
    filtered,
    beyondLimit,
    graphOnly,
    graphOnlyOutOfPool,
    combos,
    rerankPool,
    returnedChunks,
    returned,
    mergedCount,
    poolBreakdown,
    passedChunks,
    graphPoolCount,
    graphPoolMode,
    funnel,
  };
}

export type FunnelStage = ReturnType<
  typeof summarizeRetrieval
>["funnel"][number];
