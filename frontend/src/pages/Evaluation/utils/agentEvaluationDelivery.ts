import { type ChunkItem } from "./retrievalChunkItem";
import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { MaterialEntry } from "../components/EvalMaterialList/EvalMaterialList";

export function agentEntries(
  agent: NonNullable<EvalQuestion["agent"]>,
): MaterialEntry[] {
  const seen = new Map<string, MaterialEntry>();
  for (const call of agent.calls) {
    for (const result of call.results ?? []) {
      if (seen.has(result.evidence_id)) continue;
      const parts = result.parent_chunk_ids ?? [];
      const main = result.main_hits;
      seen.set(result.evidence_id, {
        id: result.evidence_id,
        chunkId: result.chunk_id,
        position: result.position,
        extended: parts.filter((chunkId) => chunkId !== result.chunk_id).length,
        from: `第 ${call.call} 次检索命中（第 ${call.round ?? "—"} 轮）`,
        hits: result.hits,
        extHits: main
          ? result.hits.filter((index) => !main.includes(index))
          : [],
        source: {
          key: result.evidence_id,
          id: result.evidence_id,
          title: result.title,
          heading: result.heading ?? null,
          text: result.text,
          chunkId: result.chunk_id,
          parts,
          relevance: result.relevance,
        },
        evidence: result.hits.map((index) => ({
          number: index + 1,
          text: agent.evidence[index]?.text ?? "",
        })),
      });
    }
  }
  return [...seen.values()].sort(
    (a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)),
  );
}

// 一个分块：命中计分项的标签有背景色；点标签打开共用的原文浮窗。
export function agentDelivery(question: EvalQuestion): ChunkItem[] {
  const items = new Map<string, ChunkItem>();
  for (const call of question.agent?.calls ?? []) {
    for (const result of call.results ?? []) {
      // Agent 的 S 编号全程稳定；重复检索不会重复交付同一条资料。
      if (!items.has(result.evidence_id))
        items.set(result.evidence_id, {
          key: result.evidence_id,
          id: result.evidence_id,
          chunkId: result.chunk_id,
          position: result.position,
          parts: result.parent_chunk_ids,
          title: result.title,
          heading: result.heading ?? null,
          text: result.text,
          relevance: result.relevance,
          hit: result.hits.length > 0,
          snapshotNote: call.full_text
            ? undefined
            : "历史记录仅保存正文摘要，可能不完整。",
        });
    }
    if (call.name === "read_context" && call.chunk_ids.length)
      items.set(`context-${call.call}`, {
        key: `context-${call.call}`,
        id: call.source_id ?? "—",
        chunkId: null,
        parts: call.chunk_ids,
        title: "读前后文",
        heading: null,
        text: call.text ?? "",
        hit: Boolean(call.read_hits?.length),
        snapshotNote: call.full_text
          ? undefined
          : "历史记录仅保存正文摘要，可能不完整。",
      });
  }
  return [...items.values()];
}
