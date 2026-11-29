import { rerankText } from "./rerankText";
import type {
  EvidenceStatusEntry,
  EvidenceStatusRow,
} from "../types/evidenceStatus";
import type { EvalQuestion } from "../../../types/api/evalQuestions";
import { evidenceFilterReason } from "./newEvidenceHits";
import { PRESET_HUES } from "../../../utils/hues";

export function agentEvidenceRows(question: EvalQuestion): EvidenceStatusRow[] {
  const agent = question.agent;
  if (!agent || !question.answerable) return [];
  return agent.evidence.map((evidence, index): EvidenceStatusRow => {
    if (!evidence.found) {
      for (const call of agent.calls) {
        const candidate = call.retrieval_diagnostics?.candidates.find(
          (item) =>
            item.hits?.includes(index) &&
            (item.agent_status ?? item.status) !== "returned",
        );
        if (candidate) {
          const status = candidate.agent_status ?? candidate.status;
          return {
            label: status === "beyond_top_k" ? "未返回" : "被过滤",
            tone: "danger",
            detail: `（第 ${call.call} 次检索：${evidenceFilterReason(call, candidate)}）`,
          };
        }
      }
      const searches = agent.calls.filter(
        (call) => call.name === "search_knowledge" && call.status === "ok",
      );
      return searches.length &&
        searches.every((call) => call.retrieval_diagnostics)
        ? {
            label: "没召回",
            tone: "neutral",
            detail: "每次检索都没召回对应分片",
          }
        : {
            label: "没拿到",
            tone: "neutral",
            detail: "历史记录未保存完整过滤原因",
          };
    }
    const matches = new Map<string, EvidenceStatusEntry>();
    for (const where of [...evidence.where].sort((a, b) => a.call - b.call)) {
      const call = agent.calls.find((item) => item.call === where.call);
      const source = call?.results?.find(
        (item) => item.evidence_id === where.evidence_id,
      );
      const context = call?.name === "read_context";
      const extended =
        !context &&
        (source && evidence.chunk_ids?.length
          ? !evidence.chunk_ids.includes(source.chunk_id ?? "")
          : source?.main_hits
            ? !source.main_hits.includes(index)
            : evidence.via === "extension");
      const label = `第 ${call?.round ?? "—"} 轮${context ? "读前后文拿到" : extended ? "扩展命中" : "检索命中"}`;
      const score = context ? "" : rerankText(source?.relevance, extended);
      const previous = matches.get(label);
      if (previous) {
        previous.count = (previous.count ?? 0) + 1;
        previous.detail = [
          ...new Set([...previous.detail.split("；"), score].filter(Boolean)),
        ].join("；");
      } else
        matches.set(label, {
          label,
          hue:
            call?.round != null && call.round > 0
              ? PRESET_HUES[(call.round - 1) % PRESET_HUES.length]
              : undefined,
          tone: context ? "info" : "success",
          dashed: extended,
          detail: score,
          count: 1,
        });
    }
    const entries = [...matches.values()];
    return entries.length
      ? {
          ...entries[0],
          matches: entries,
          hitCount: entries.reduce((sum, entry) => sum + (entry.count ?? 0), 0),
        }
      : {
          label:
            evidence.via === "extension"
              ? "扩展命中"
              : evidence.via === "context"
                ? "读前后文拿到"
                : "检索命中",
          tone: "success",
          detail: "",
        };
  });
}
