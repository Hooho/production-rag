import { type ChunkItem } from "../../utils/retrievalChunkItem";
import { useState } from "react";
import {
  ChunkOriginalDialog,
  type ChunkOriginal,
} from "../ChunkOriginalDialog/ChunkOriginalDialog";
import type { EvalAgentCall } from "../../../../types/api/evalAgentResults";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import {
  newEvidenceHits,
  evidenceFilterReason,
  filteredRankingText,
} from "../../utils/newEvidenceHits";
import { chunkLabel } from "../../utils/chunkLabel";
import { Tag } from "../../../../components/Tag/Tag";

// 每次工具调用按计分项展示，标签指向实际含有该计分项的分片。
export function AgentCallEvidence({
  question,
  call,
  items,
}: {
  question: EvalQuestion;
  call: EvalAgentCall;
  items: ChunkItem[];
}) {
  const [selected, setSelected] = useState<ChunkOriginal | null>(null);
  const evidence = question.answerable ? (question.agent?.evidence ?? []) : [];
  const freshHits = newEvidenceHits(
    question.agent?.calls ?? [],
    call,
    evidence,
  );
  const returned = new Map<
    string,
    {
      item: ChunkItem;
      chunkId: string | null;
      position?: number | null;
      extended: boolean;
    }
  >();
  for (const item of items) {
    for (const chunkId of item.parts?.length
      ? item.parts
      : [item.chunkId ?? null]) {
      const key = `${item.key}:${chunkId ?? "unknown"}`;
      const direct = chunkId === item.chunkId;
      if (!returned.has(key) || direct)
        returned.set(key, {
          item,
          chunkId,
          position: direct
            ? item.position
            : call.name === "read_context"
              ? call.positions?.[call.chunk_ids.indexOf(chunkId ?? "")]
              : undefined,
          extended: call.name !== "read_context" && !direct,
        });
    }
  }
  return (
    <>
      <ul className="ag-evidence-trace ag-call-evidence">
        {evidence.map((quote, index) => {
          const rows = new Map<
            string,
            {
              item: ChunkItem;
              chunkId: string | null;
              position?: number | null;
              extended: boolean;
            }
          >();
          for (const item of items) {
            const ids = item.parts?.length
              ? item.parts
              : item.chunkId
                ? [item.chunkId]
                : [];
            const matched = ids.filter((id) => quote.chunk_ids?.includes(id));
            for (const chunkId of matched)
              if (!rows.has(chunkId) || chunkId === item.chunkId)
                rows.set(chunkId, {
                  item,
                  chunkId,
                  position:
                    quote.positions?.[quote.chunk_ids!.indexOf(chunkId)] ??
                    (chunkId === item.chunkId ? item.position : undefined),
                  extended:
                    call.name !== "read_context" && chunkId !== item.chunkId,
                });
            // 旧记录未保存计分项分片 ID 时，使用这次调用保存的逐计分项命中记录。
            if (
              !matched.length &&
              !quote.chunk_ids?.length &&
              (call.results
                ?.find((result) => result.evidence_id === item.id)
                ?.hits.includes(index) ||
                call.read_hits?.includes(index))
            ) {
              rows.set(item.key, {
                item,
                chunkId: item.chunkId ?? null,
                position: item.position,
                extended: false,
              });
            }
          }
          const hit =
            rows.size > 0 ||
            call.hits.includes(index) ||
            Boolean(call.read_hits?.includes(index));
          const rejected = !hit
            ? call.retrieval_diagnostics?.candidates
                .filter(
                  (candidate) =>
                    candidate.hits?.includes(index) &&
                    (candidate.agent_status ?? candidate.status) !== "returned",
                )
                .sort(
                  (a, b) => (a.rrf_rank ?? Infinity) - (b.rrf_rank ?? Infinity),
                )[0]
            : undefined;
          return (
            <li
              key={index}
              className={
                hit
                  ? "is-hit"
                  : `is-miss${rejected && rejected.agent_status !== "beyond_top_k" ? " is-filtered" : ""}`
              }
            >
              <b>{hit ? "✓" : "—"}</b>
              <span>
                {quote.label
                  ? `[计分项 ${index + 1}：${quote.label}]`
                  : `[计分项 ${index + 1}]`}
              </span>
              {hit ? (
                <small>命中了</small>
              ) : (
                <Tag
                  tone={
                    rejected && rejected.agent_status !== "beyond_top_k"
                      ? "danger"
                      : "neutral"
                  }
                  size="sm"
                >
                  {rejected
                    ? rejected.agent_status === "beyond_top_k"
                      ? "未返回"
                      : "被过滤"
                    : "本次没命中"}
                </Tag>
              )}
              {rejected && (
                <>
                  <small>（{evidenceFilterReason(call, rejected)}）</small>
                  {filteredRankingText([rejected]) && (
                    <small>{filteredRankingText([rejected])}</small>
                  )}
                </>
              )}
              {hit && freshHits.has(index) && (
                <Tag tone="success" size="sm">
                  本次新命中
                </Tag>
              )}
              {[...rows].map(([key, row]) => (
                <Tag
                  key={key}
                  size="sm"
                  tone={row.extended ? "accent" : "info"}
                  outline={row.extended}
                  className={row.extended ? "is-dashed" : undefined}
                  title={[
                    row.item.title,
                    row.extended ? "通过相邻分片扩展拿到" : "",
                    "点击查看原文",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  onClick={() =>
                    setSelected({
                      label: chunkLabel(row.position, row.chunkId),
                      chunkId: row.chunkId,
                      sources: [row.item],
                      evidence: [{ number: index + 1, text: quote.text }],
                    })
                  }
                >
                  {row.extended
                    ? "扩展命中 "
                    : call.name === "read_context"
                      ? "读前后文命中 "
                      : "检索命中 "}
                  {row.chunkId || row.position != null
                    ? chunkLabel(row.position, row.chunkId)
                    : "查看原文"}
                </Tag>
              ))}
              {hit && !rows.size && <small>历史记录未保存对应分片</small>}
            </li>
          );
        })}
      </ul>
      <div className="ag-returned-chunks">
        <strong>
          {call.name === "read_context"
            ? "本次读取到的分片"
            : "本次检索到的分片"}
        </strong>
        <div className="ag-returned-groups">
          {returned.size ? (
            items.map((item) => (
              <div key={item.key}>
                <div className="ag-call-param-values">
                  {[...returned]
                    .filter(([, row]) => row.item.key === item.key)
                    .map(([key, row]) => (
                      <Tag
                        key={key}
                        size="sm"
                        tone={row.extended ? "accent" : "info"}
                        outline={row.extended}
                        className={row.extended ? "is-dashed" : undefined}
                        title={[row.item.title, "点击查看原文"]
                          .filter(Boolean)
                          .join(" · ")}
                        onClick={() => {
                          const hits = evidence.flatMap((quote, index) =>
                            row.chunkId &&
                            quote.chunk_ids?.includes(row.chunkId)
                              ? [{ number: index + 1, text: quote.text }]
                              : [],
                          );
                          setSelected({
                            label: chunkLabel(row.position, row.chunkId),
                            chunkId: row.chunkId,
                            sources: [row.item],
                            evidence: hits,
                          });
                        }}
                      >
                        {row.extended ? "扩展 " : ""}
                        {row.chunkId || row.position != null
                          ? chunkLabel(row.position, row.chunkId)
                          : "查看原文"}
                      </Tag>
                    ))}
                </div>
                {call.name === "search_knowledge" &&
                  (() => {
                    const result = call.results?.find(
                      (source) => source.chunk_id === item.chunkId,
                    );
                    const absent = result?.retrieval_recorded
                      ? "未召回"
                      : "未记录";
                    return (
                      <blockquote className="ag-chunk-ranks">
                        向量排名：{result?.vector_rank ?? absent} · 关键词排名：
                        {result?.keyword_rank ?? absent} · 重排分数：
                        {(result?.rerank_score ?? result?.relevance)?.toFixed(
                          4,
                        ) ?? "未记录"}
                      </blockquote>
                    );
                  })()}
              </div>
            ))
          ) : (
            <small className="ag-muted">没有返回分片</small>
          )}
        </div>
      </div>
      <ChunkOriginalDialog value={selected} onClose={() => setSelected(null)} />
    </>
  );
}
