import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { EvalRetry } from "../../../types/api/evalRetrievalResults";
import type { EvalRun } from "../../../types/api/evalRuns";
import { chunkLabel } from "./chunkLabel";
import type {
  EvidenceStatusEntry,
  EvidenceStatusRow,
} from "../types/evidenceStatus";
import { rerankText } from "./rerankText";
import {
  evidenceChunkLists,
  graphRelationFilter,
} from "./retrievalEvidenceTargets";

// 计分项命中情况：每个计分项一个结果标签（检索命中 / 父块扩展命中 / 读前后文拿到 / 被过滤 / 没召回 / 没拿到），后面写细节。
// 关系命中用青色，和分片命中的绿、被过滤的红区分开。
const RELATION_HIT_HUE = 190;
// 计分项命中情况（两边各一列）：从逐题结果算出每个计分项的结果标签和细节。
// 固定流程按最后交给模型的资料算（补充检索、被清空都考虑），没拿到的写丢在哪一步；Agent 重点写第几轮拿到的。
function chunkItemsOf(
  sources: EvalQuestion["sources"] | EvalRetry["sources"] | undefined,
) {
  return (sources ?? []).map((source) => {
    const extra = source as {
      id: string;
      chunk_id?: string | null;
      position?: number | null;
      parent_chunk_ids?: string[];
    };
    return {
      id: extra.id,
      chunkId: extra.chunk_id ?? null,
      position: extra.position ?? null,
      relevance: source.relevance,
      parts: extra.parent_chunk_ids ?? (extra.chunk_id ? [extra.chunk_id] : []),
    };
  });
}

export function fixedEvidenceRows(
  question: EvalQuestion,
  config: EvalRun["config"],
): EvidenceStatusRow[] {
  const evidenceLists = evidenceChunkLists(question);
  const total = question.answerable ? evidenceLists.length : 0;
  const items = chunkItemsOf(question.sources);
  const retry = question.retry;
  const retryItems = chunkItemsOf(retry?.sources);
  const usedRetry = Boolean(question.sufficiency?.retry_used);
  return Array.from({ length: total }, (_, evidence): EvidenceStatusRow => {
    const fixed = usedRetry
      ? retry?.evidence?.[evidence]
      : question.evidence?.[evidence];
    if (question.cleared)
      return {
        label: "被过滤",
        tone: "danger",
        detail: "（被充分性判断清空，线上会直接拒答）",
      };
    const finalItems = usedRetry ? retryItems : items;
    const chunkIds = evidenceLists[evidence] ?? [];
    const carriers = finalItems.filter((item) =>
      (item.parts ?? []).some((chunkId) => chunkIds.includes(chunkId)),
    );
    const from = usedRetry ? "补充检索的" : "检索的";
    if (carriers.length) {
      const matches: EvidenceStatusEntry[] = [];
      for (const direct of [true, false]) {
        const sources = carriers.filter(
          (item) =>
            (item.chunkId
              ? chunkIds.includes(item.chunkId)
              : fixed?.via !== "extension") === direct,
        );
        if (!sources.length) continue;
        matches.push({
          label: direct ? "分片命中" : "扩展命中",
          tone: "success",
          dashed: !direct,
          detail: sources
            .map((item) => {
              const chunk = `${from}${chunkLabel(item.position, item.chunkId)}`;
              if (direct) {
                const score = rerankText(
                  item.relevance ??
                    (!usedRetry ? fixed?.rerank_probability : undefined),
                );
                return `${chunk}${score ? `（${score}）` : ""}`;
              }
              const extended = item.parts
                .filter(
                  (chunkId) =>
                    chunkId !== item.chunkId && chunkIds.includes(chunkId),
                )
                .map((chunkId) =>
                  chunkLabel(
                    question.agent?.evidence[evidence]?.positions?.[
                      chunkIds.indexOf(chunkId)
                    ],
                    chunkId,
                  ),
                )
                .join("、");
              return `${chunk}（扩展分片：${extended}）`;
            })
            .join("；"),
        });
      }
      return { ...matches[0], matches };
    }
    const diagnostics = usedRetry ? retry?.diagnostics : question.diagnostics;
    const relationIds = new Set(chunkIds);
    const relationMatches =
      (usedRetry ? retry?.relations : question.relations)?.filter(
        (relation) => relation.chunk_id && relationIds.has(relation.chunk_id),
      ) ?? [];
    const contextMatches = (diagnostics?.context_relations?.items ?? []).filter(
      (relation) =>
        relation.status === "context" &&
        relation.chunk_id &&
        relationIds.has(relation.chunk_id),
    );
    if (
      fixed?.via === "relation" ||
      relationMatches.length ||
      contextMatches.length
    ) {
      const chunkReason =
        fixed?.status === "not_recalled"
          ? "对应分片未召回到分片候选"
          : mergeOutcome(fixed, false, config).text;
      return {
        label: "关系命中",
        tone: "success",
        hue: RELATION_HIT_HUE,
        detail: `对应图谱关系已进入上下文；分片：${chunkReason}`,
      };
    }
    const row =
      usedRetry && !retry?.evidence
        ? {
            label: "没拿到",
            tone: "danger" as const,
            detail: "补充检索未命中，历史记录未保存过滤原因",
          }
        : (fixed?.status === "not_recalled" ||
              fixed?.status === "graph_relation_filtered") &&
            graphRelationFilter(question, evidence, usedRetry)
          ? {
              label: "被过滤",
              tone: "danger" as const,
              detail: `图关系已召回，${graphRelationFilter(question, evidence, usedRetry)}`,
            }
          : lostRow(fixed, config);
    return retry && !usedRetry
      ? { ...row, detail: `${row.detail}；补充检索没采用` }
      : row;
  });
}

// 固定流程没交给模型的计分项：丢在哪一步（第一次检索的记录）。没召回单独一类，其余都算被过滤，括号里写原因。
function lostRow(
  fixed: EvalQuestion["evidence"][number] | undefined,
  config: EvalRun["config"],
): EvidenceStatusRow {
  const outcome = mergeOutcome(fixed, false, config);
  if (!fixed || fixed.status === "not_recalled")
    return { label: "没召回", tone: "neutral", detail: "每一路都没召回" };
  return {
    label: "被过滤",
    tone: "danger",
    detail: `（${outcome.text.replace(/，被过滤$/, "")}）`,
  };
}

function mergeOutcome(
  fixed: EvalQuestion["evidence"][number] | undefined,
  given: boolean,
  config: EvalRun["config"],
) {
  if (given) return { ok: true, text: "交给模型了" };
  const score =
    typeof fixed?.rerank_probability === "number"
      ? `重排分 ${fixed.rerank_probability.toFixed(2)}`
      : "";
  switch (fixed?.status) {
    case "graph_relation_filtered":
      return {
        ok: false,
        text: `图关系已召回，${fixed?.graph_filter_reason ?? "关系筛选未保留"}`,
      };
    case "not_recalled":
    case undefined:
      return { ok: false, text: "每一路都没召回" };
    case "not_in_pool":
      return {
        ok: false,
        text: config.methods?.includes("graph")
          ? "未进入候选池：普通候选按融合排名筛选，图独有候选按图排名额外筛选"
          : `合并后排第 ${fixed.rrf_rank ?? "—"} 名，没进候选池（前 ${config.pool_size ?? "—"} 段）`,
      };
    case "filtered_low_score":
      return {
        ok: false,
        text: `进了重排，${score ? `${score}，` : "重排分"}低于阈值 ${typeof config.min_score === "number" ? config.min_score.toFixed(2) : "—"}，被过滤`,
      };
    case "beyond_budget":
      return { ok: false, text: "超出剩余来源 token 预算，未单独入选" };
    case "beyond_limit":
      return {
        ok: false,
        text: `重排第 ${fixed.rerank_rank ?? "—"} 名，重排分 ${fixed.rerank_probability?.toFixed(2) ?? "未记录"}，超出返回的 ${config.return_limit ?? "—"} 段`,
      };
    default:
      return { ok: false, text: "进了候选池，但没交给模型" };
  }
}
