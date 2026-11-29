import { useEffect, useState, type ReactNode } from "react";
import { getChunkOriginals } from "../../../../dao/documentChunks";
import type { ChunkOriginal } from "../../../../types/api/documentChunks";
import type { RetrievalCandidate } from "../../../../types/api/retrievalTypes";
import { ChunkOriginalPanel } from "../../../ChunkOriginalPanel/ChunkOriginalPanel";
import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import Table from "../../../Table/Table";
import { DIAGNOSTICS_PAGE_SIZE } from "../../constants";
import { enteredByGraph } from "../../utils/candidates";
import { CandidateChunkRow } from "../CandidateChunkRow/CandidateChunkRow";
import { RetrievalMethodFilter } from "../RetrievalMethodFilter/RetrievalMethodFilter";

// 一组候选分片的弹窗：分片、分数、各路名次、原文。
// 「交给重排的候选池」和「最终返回给回答模型的分片」两处共用。
// scoreKind 决定分数列写什么：rrf 是融合得分，rerank 是重排概率。
// splitQuota 把「靠图检索名额补进来的」那几片单独分段，和候选池里一样。
export function CandidateChunksDialog({
  open,
  title,
  lead,
  leadNote,
  candidates,
  queries,
  relations,
  scoreKind = "rrf",
  splitQuota = false,
  rrfK = 60,
  fusion,
  onClose,
}: {
  open: boolean;
  title: string;
  lead: ReactNode;
  leadNote?: ReactNode;
  candidates: RetrievalCandidate[];
  queries: string[];
  relations?: Map<string, string>;
  scoreKind?: "rrf" | "rerank";
  splitQuota?: boolean;
  // RRF 的常数和融合方式：算式要按这次实际用的参数写出来。
  rrfK?: number;
  fusion?: string;
  onClose: () => void;
}) {
  const [chunkOpen, setChunkOpen] = useState<string | null>(null);
  // 分片多的时候翻页看，一页六条，和候选明细一样。
  const [page, setPage] = useState(1);
  const [selectedMethods, setSelectedMethods] = useState<string[]>([
    "keyword",
    "dense",
    "graph",
  ]);
  const filteredCandidates = candidates.filter((item) =>
    item.retrieval_methods.some((method) => selectedMethods.includes(method)),
  );
  const quota = splitQuota ? filteredCandidates.filter(enteredByGraph) : [];
  const rest = splitQuota
    ? filteredCandidates.filter((item) => !enteredByGraph(item))
    : filteredCandidates;
  const graphOrdered = quota.some((item) => item.pool_via === "graph");
  // 每一行是一篇分片，或「图检索名额补进来的」那一段的分隔行；翻页按行翻。
  type Entry =
    | { kind: "chunk"; item: RetrievalCandidate }
    | { kind: "group"; count: number };
  const entries: Entry[] = [];
  for (const item of rest) entries.push({ kind: "chunk", item });
  if (quota.length > 0) {
    entries.push({ kind: "group", count: quota.length });
    for (const item of quota) entries.push({ kind: "chunk", item });
  }
  const pageCount = Math.max(
    1,
    Math.ceil(entries.length / DIAGNOSTICS_PAGE_SIZE),
  );
  const visiblePage = Math.min(page, pageCount);
  const pageStart = (visiblePage - 1) * DIAGNOSTICS_PAGE_SIZE;
  const visible = entries.slice(pageStart, pageStart + DIAGNOSTICS_PAGE_SIZE);
  // 「图检索名额补进来的」那行分隔不算一条分片，翻页显示的条数要把它排除。
  const groupIndex = quota.length > 0 ? rest.length : -1;
  const firstChunk =
    groupIndex >= 0 && groupIndex < pageStart ? pageStart - 1 : pageStart;
  const chunkRows = visible.filter((entry) => entry.kind === "chunk").length;
  // 分片正文：候选里带的 preview 是「上下文说明 + 正文」拼起来的，看不出这一片到底写了什么。
  // 原文接口返回的就是这一片自己的正文，按当前页取一次，读过的不再取。
  const [originals, setOriginals] = useState<Record<string, ChunkOriginal>>({});
  const missingOriginals = visible
    .filter((entry) => entry.kind === "chunk")
    .map((entry) => (entry.kind === "chunk" ? entry.item.chunk_id : ""))
    .filter((id) => id && !originals[id])
    .join(",");
  useEffect(() => {
    if (!missingOriginals) return;
    let cancelled = false;
    getChunkOriginals(missingOriginals.split(","))
      .then((result) => {
        if (cancelled) return;
        setOriginals((previous) => {
          const next = { ...previous };
          for (const item of result.items) next[item.chunk_id] = item;
          return next;
        });
      })
      .catch(() => {
        // 读不到正文就退回候选里带的预览，不打断这一页的查看。
      });
    return () => {
      cancelled = true;
    };
  }, [missingOriginals]);
  return (
    <DetailDialog open title={title} onClose={onClose} size="table">
      <div className="diag">
        <p className="diag-part-lead">
          <strong>{lead}</strong>
          {leadNote ? <small>{leadNote}</small> : null}
        </p>
        <RetrievalMethodFilter
          selected={selectedMethods}
          onChange={(methods) => {
            setSelectedMethods(methods);
            setPage(1);
          }}
        />
        <p className="diag-scroll-hint">表格可左右滑动查看分数</p>
        <Table
          containerProps={{ className: "diag-table-wrap" }}
          className="diag-table diag-pool"
        >
          <thead>
            <tr>
              <th>序号</th>
              <th title="这一片自己的正文">分片</th>
              {relations && <th className="diag-relations">来自哪些关系</th>}
              <th
                title={
                  scoreKind === "rerank"
                    ? "重排模型给的概率"
                    : `RRF 得分 = Σ 1 / (${rrfK} + 名次)`
                }
              >
                {scoreKind === "rerank" ? "重排概率" : "RRF 分"}
              </th>
              <th>各路名次</th>
              <th title="这一片出自哪份文档、哪个版本、哪一页、哪一小节">
                来源
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredCandidates.length === 0 && (
              <tr>
                <td colSpan={relations ? 6 : 5}>没有符合筛选条件的分片</td>
              </tr>
            )}
            {visible.map((entry, index) =>
              entry.kind === "group" ? (
                // 名额补进来的单独一段，别和 RRF 名前面几个混在一起。
                <tr className="diag-pool-group" key={`group-${index}`}>
                  <td colSpan={relations ? 6 : 5}>
                    {graphOrdered
                      ? `只被图找到的 ${entry.count} 个：不比 RRF 名次，按图检索的名次进重排`
                      : `图检索名额补进来的 ${entry.count} 个：RRF 名次不够，靠名额进池`}
                  </td>
                </tr>
              ) : (
                <CandidateChunkRow
                  key={entry.item.chunk_id}
                  item={entry.item}
                  serial={
                    entries
                      .slice(0, pageStart + index + 1)
                      .filter((value) => value.kind === "chunk").length
                  }
                  body={originals[entry.item.chunk_id]?.content}
                  relations={relations}
                  scoreKind={scoreKind}
                  rrfK={rrfK}
                  fusion={fusion}
                  queries={queries}
                  onOpenOriginal={setChunkOpen}
                />
              ),
            )}
          </tbody>
        </Table>
        <div className="diag-pagination" aria-label="分片明细分页">
          <span aria-live="polite">
            显示第 {chunkRows ? firstChunk + 1 : 0}–{firstChunk + chunkRows}{" "}
            条，共 {filteredCandidates.length} 条
          </span>
          <div className="diag-pagination-controls">
            <button
              type="button"
              disabled={visiblePage === 1}
              onClick={() => setPage(Math.max(1, visiblePage - 1))}
            >
              上一页
            </button>
            <span>
              第 {visiblePage} / {pageCount} 页
            </span>
            <button
              type="button"
              disabled={visiblePage === pageCount}
              onClick={() => setPage(Math.min(pageCount, visiblePage + 1))}
            >
              下一页
            </button>
          </div>
        </div>
        {/* 「原文」打开的内容是伴随浮窗，贴着按钮出现。正文这一页已经取过，直接传进去，不用再读一次。 */}
        {chunkOpen && (
          <ChunkOriginalPanel
            chunkId={chunkOpen}
            chunk={originals[chunkOpen]}
            onClose={() => setChunkOpen(null)}
          />
        )}
      </div>
    </DetailDialog>
  );
}
