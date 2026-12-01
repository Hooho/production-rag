import { useState } from "react";
import type { RetrievalDiagnosticsData } from "../../../types/api/retrievalTypes";
import { textQueries } from "../utils/candidates";
import { summarizeRetrieval } from "../utils/summarizeRetrieval";

export function useRetrievalDiagnostics(data: RetrievalDiagnosticsData) {
  const candidates = data.candidates ?? [];
  const lists = data.lists ?? [];
  const config = data.config;
  const timings = data.timings ?? {};
  const graph = data.graph;
  // 候选明细在弹窗里看：一页只列六条，页面上不用摊开一张宽表。
  const [candidatesOpen, setCandidatesOpen] = useState(false);
  // 最终返回给回答模型的分片单独看：和候选明细同一个弹窗，只是只列返回的那些。
  const [returnedOpen, setReturnedOpen] = useState(false);
  // 原始排名表：整块收进弹窗，页面上只留一个入口；弹窗里用标签切换每张表。
  const [rankOpen, setRankOpen] = useState(false);
  // 交给重排的候选池单独看：页面上只留一个入口，内容在弹窗里。
  const [poolOpen, setPoolOpen] = useState(false);
  // 图检索留下的关系和去向（放进上下文 / 额度不够没放）：入口在混合检索最后单独一块（关系不进融合），内容在弹窗里。
  const [relationsOpen, setRelationsOpen] = useState(false);
  const contextRelations = data.context_relations;
  const placedRelations = (contextRelations?.items ?? []).filter(
    (item) => item.status === "context",
  ).length;
  // 「被哪几路找到」里的分片数字：点开看这一组具体是哪些分片、各路排第几。
  const [comboOpen, setComboOpen] = useState<string | null>(null);
  // 漏斗里「交给重排」「相关性 ≥ 阈值」「最终返回」三行的数字：点开看这一行具体留下了哪些分片。
  const [funnelStage, setFunnelStage] = useState<string | null>(null);
  const {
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
  } = summarizeRetrieval(data);

  // 漏斗里的数字点开：交给重排看候选池，另外两行各自看这一批分片。
  const openFunnelStage = (kind: string) => {
    if (kind === "pool") setPoolOpen(true);
    else setFunnelStage(kind);
  };
  const queries = textQueries(data);
  const methods = config.methods ?? [
    ...new Set(lists.map((list) => list.method)),
  ];
  const textLists = lists.filter((list) => list.method !== "graph");
  const graphLists = lists.filter((list) => list.method === "graph");
  // 图检索那一路的关系：候选明细悬停时说明这一片是通过哪几条关系找到的。
  const graphRelations = new Map<string, string>();
  for (const row of [
    ...(graph?.relation_candidates ?? []),
    ...(graph?.entity_relations ?? []),
    ...(graph?.relation_matches ?? []),
  ])
    graphRelations.set(
      row.relation_id,
      `${row.source} → ${row.category} → ${row.target}\n${row.description ?? ""}${row.evidence ? `\n「${row.evidence}」` : ""}`,
    );

  return {
    candidates,
    lists,
    config,
    timings,
    graph,
    contextRelations,
    placedRelations,
    candidatesOpen,
    setCandidatesOpen,
    returnedOpen,
    setReturnedOpen,
    rankOpen,
    setRankOpen,
    poolOpen,
    setPoolOpen,
    relationsOpen,
    setRelationsOpen,
    comboOpen,
    setComboOpen,
    funnelStage,
    setFunnelStage,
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
    openFunnelStage,
    queries,
    methods,
    textLists,
    graphLists,
    graphRelations,
  };
}

export type DiagnosticsState = ReturnType<typeof useRetrievalDiagnostics>;
