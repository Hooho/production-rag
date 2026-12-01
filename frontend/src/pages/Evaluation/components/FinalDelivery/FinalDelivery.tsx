import { rerankText } from "../../utils/rerankText";
import { useState } from "react";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { Tag } from "../../../../components/Tag/Tag";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import {
  ChunkOriginalDialog,
  type ChunkOriginal,
} from "../ChunkOriginalDialog/ChunkOriginalDialog";
import {
  EvalEvidenceAnnotation,
  EvalEvidenceFilter,
  useEvalEvidenceFilter,
} from "../../../../components/EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import { SourceTag } from "../../../../components/SourceTag/SourceTag";
import { chunkLabel } from "../../utils/chunkLabel";
import type { ChunkItem } from "../../utils/retrievalChunkItem";
import { evidenceChunkLists } from "../../utils/retrievalEvidenceTargets";
import { groupDeliveredChunks } from "./groupDeliveredChunks";

// 按来源编号分组，每组内合并同一分片；不同来源可能覆盖同一个分片。
export function FinalDelivery({
  question,
  items,
  unavailable = false,
}: {
  question: EvalQuestion;
  items: ChunkItem[];
  unavailable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<ChunkOriginal | null>(null);
  const lists = question.answerable ? evidenceChunkLists(question) : [];
  const evidence = question.agent?.evidence.length
    ? question.agent.evidence
    : question.evidence;
  const { groups, chunks, expandedChunks } = groupDeliveredChunks(items, lists);
  const evidenceFilter = useEvalEvidenceFilter(
    [...groups.values()].flatMap((rows) => [...rows.values()]),
    (row) => ({ chunkId: row.chunkId }),
  );
  const visibleRows = new Set(evidenceFilter.rows);
  const visibleGroups = [...groups]
    .map(
      ([id, rows]) =>
        [
          id,
          new Map([...rows].filter(([, row]) => visibleRows.has(row))),
        ] as const,
    )
    .filter(([, rows]) => rows.size > 0);
  return (
    <div className="ag-delivery">
      <button
        type="button"
        className="ag-delivery-open"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span className="ag-tool">最终交付给模型的资料</span>
        <small>
          {groups.size} 条来源 · {chunks.size} 个分片（含扩展{" "}
          {expandedChunks.size} 片）
        </small>
        <span aria-hidden="true">查看 →</span>
      </button>
      <DetailDialog
        open={open}
        title="最终交付给模型的资料"
        onClose={() => setOpen(false)}
      >
        <p className="ag-muted">
          {groups.size} 条来源 · {chunks.size} 个分片（含扩展{" "}
          {expandedChunks.size} 片）
        </p>
        {!unavailable && groups.size > 0 && (
          <EvalEvidenceFilter filter={evidenceFilter} />
        )}
        {unavailable ? (
          <p className="ag-muted">这次评测没有保存最终交付资料。</p>
        ) : groups.size === 0 ? (
          <p className="ag-muted">
            {question.cleared
              ? "资料已清空，没有最终交付。"
              : "没有最终交付资料。"}
          </p>
        ) : visibleGroups.length === 0 ? (
          <p className="ag-muted">没有符合筛选条件的分片。</p>
        ) : (
          <ul className="ag-delivery-groups">
            {visibleGroups
              .sort(([a], [b]) =>
                a.localeCompare(b, undefined, { numeric: true }),
              )
              .map(([id, rows]) => (
                <li className="ag-delivery-group" key={id}>
                  <details
                    className="ag-delivery-source"
                    open={[...rows.values()].some((row) => row.hits.length > 0)}
                  >
                    <summary className="ag-delivery-group-head">
                      <SourceTag id={id} />
                      <small>
                        {rows.size} 个分片
                        {![...rows.values()].some(
                          (row) => row.hits.length > 0,
                        ) && "（未命中计分项）"}
                      </small>
                      <span
                        className="ag-delivery-source-toggle"
                        aria-hidden="true"
                      />
                    </summary>
                    <blockquote className="ag-delivery-quote">
                      <ul>
                        {[...rows]
                          .sort(([a], [b]) =>
                            a.localeCompare(b, undefined, { numeric: true }),
                          )
                          .map(([key, row]) => {
                            const direct = row.sources.some(
                              (item) =>
                                !item.key.startsWith("context-") &&
                                item.chunkId === row.chunkId,
                            );
                            const extended =
                              !direct &&
                              row.sources.some(
                                (item) => !item.key.startsWith("context-"),
                              );
                            const score = [
                              ...new Set(
                                row.sources
                                  .map((item) =>
                                    rerankText(item.relevance, extended),
                                  )
                                  .filter(Boolean),
                              ),
                            ].join("、");
                            return (
                              <li key={key}>
                                <EvalEvidenceAnnotation chunkId={row.chunkId} />
                                <button
                                  type="button"
                                  className={`ag-delivery-row ${row.hits.length ? "" : "is-non-evidence"}`}
                                  aria-haspopup="dialog"
                                  onClick={() =>
                                    setSelected({
                                      label: chunkLabel(
                                        row.position,
                                        row.chunkId,
                                      ),
                                      chunkId: row.chunkId,
                                      sources: row.sources,
                                      evidence: row.hits.map((index) => ({
                                        number: index + 1,
                                        text: evidence[index]?.text ?? "",
                                      })),
                                    })
                                  }
                                >
                                  <strong>
                                    {row.chunkId
                                      ? chunkLabel(
                                          row.position,
                                          row.chunkId,
                                        ).replace(/第 (\d+) 片/, "第$1分片")
                                      : "资料"}
                                  </strong>
                                  <Tag
                                    size="sm"
                                    tone={direct ? "success" : "info"}
                                    outline={extended}
                                    className={
                                      extended ? "is-dashed" : undefined
                                    }
                                  >
                                    {direct
                                      ? row.hits.length
                                        ? "检索命中"
                                        : "检索返回"
                                      : extended
                                        ? row.hits.length
                                          ? "扩展命中"
                                          : "扩展返回"
                                        : "读前后文"}
                                  </Tag>
                                  <Tag
                                    size="sm"
                                    tone={
                                      row.hits.length ? "success" : "neutral"
                                    }
                                    className={
                                      row.hits.length
                                        ? undefined
                                        : "ag-non-evidence"
                                    }
                                  >
                                    {row.hits.length
                                      ? `计分项 ${row.hits.map((index) => index + 1).join("、")}`
                                      : "未关联计分项"}
                                  </Tag>
                                  {score && (
                                    <span className="ag-delivery-score">
                                      {score}
                                    </span>
                                  )}
                                  <small>查看原文 →</small>
                                </button>
                              </li>
                            );
                          })}
                      </ul>
                    </blockquote>
                  </details>
                </li>
              ))}
          </ul>
        )}
        <ChunkOriginalDialog
          value={selected}
          onClose={() => setSelected(null)}
        />
      </DetailDialog>
    </div>
  );
}
