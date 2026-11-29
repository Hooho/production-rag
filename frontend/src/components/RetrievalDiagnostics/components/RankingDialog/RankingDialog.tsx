import { useEffect, useState } from "react";
import { getChunkOriginals } from "../../../../dao/documentChunks";
import type { ChunkOriginal } from "../../../../types/api/documentChunks";
import type { RetrievalList } from "../../../../types/api/retrievalTypes";
import { ChunkOriginalPanel } from "../../../ChunkOriginalPanel/ChunkOriginalPanel";
import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import { SkeletonBlock } from "../../../LoadingSkeleton/LoadingSkeleton";
import Table from "../../../Table/Table";
import { formatNumber } from "../../../../utils/formatNumber";
import { METHOD_LABELS, RAW_SCORE_LABELS } from "../../constants";
import { RetrievalMethodFilter } from "../RetrievalMethodFilter/RetrievalMethodFilter";
import { RrfTerm } from "../RrfTerm/RrfTerm";

// 原始排名表每页六条：表格框高度固定，切换标签时框的大小不变。
const RANK_PAGE_SIZE = 6;

export function RankingDialog({
  open,
  lists,
  queries,
  rrfK,
  graphRelations,
  onClose,
}: {
  open: boolean;
  lists: RetrievalList[];
  queries: string[];
  rrfK: number;
  graphRelations: ReadonlyMap<string, string>;
  onClose: () => void;
}) {
  const [rankIndex, setRankIndex] = useState(0);
  const [rankPage, setRankPage] = useState(1);
  // 正在看原文的那一片：点「更多」打开伴随浮窗。
  const [chunkOpen, setChunkOpen] = useState<string | null>(null);
  // 当前这一页分片的原文：来源列显示原文预览，「更多」看全文。读过的留在里面，翻页不用重读。
  const [chunkOriginals, setChunkOriginals] = useState<
    Record<string, ChunkOriginal>
  >({});
  // 候选明细里按召回方式过滤和翻页的状态放在弹窗组件里（见 CandidateDetailDialog）。
  // 换标签或排名表换了，回到第一页，避免沿用旧页码后看到空白表格。
  useEffect(() => {
    setRankPage(1);
  }, [lists.length, rankIndex]);
  const listLabel = (list: RetrievalList) =>
    list.method === "graph"
      ? list.query
      : `${METHOD_LABELS[list.method] ?? list.method} · Q${queries.indexOf(list.query) + 1} ${list.query}`;

  // 标签上只放短标签（召回方式 + 检索词序号），完整的检索词写在表格上方。
  const listTabLabel = (list: RetrievalList) =>
    list.method === "graph"
      ? list.query
      : `${METHOD_LABELS[list.method] ?? list.method} · Q${queries.indexOf(list.query) + 1}`;

  // 当前标签对应的那张表，以及这张表自己的分页。
  const activeList = lists[rankIndex];
  const activeHits = activeList?.hits ?? [];
  const rankPageCount = Math.max(
    1,
    Math.ceil(activeHits.length / RANK_PAGE_SIZE),
  );
  const visibleRankPage = Math.min(rankPage, rankPageCount);
  const rankStart = (visibleRankPage - 1) * RANK_PAGE_SIZE;
  const rankEnd = Math.min(rankStart + RANK_PAGE_SIZE, activeHits.length);
  const visibleRankHits = activeHits.slice(rankStart, rankEnd);
  // 来源列要显示原文预览：切页或切标签后取一次当前这一页分片的原文，读过的不再读。
  const missingChunkKey = visibleRankHits
    .map((hit) => hit.chunk_id)
    .filter((id) => !chunkOriginals[id])
    .join(",");
  useEffect(() => {
    if (!open || !missingChunkKey) return;
    let cancelled = false;
    getChunkOriginals(missingChunkKey.split(","))
      .then((result) => {
        if (cancelled) return;
        setChunkOriginals((previous) => {
          const next = { ...previous };
          for (const item of result.items) next[item.chunk_id] = item;
          return next;
        });
      })
      .catch(() => {
        // 读不到原文就只留标题，不打断这一页的查看。
      });
    return () => {
      cancelled = true;
    };
  }, [open, missingChunkKey]);
  const [rankMethods, setRankMethods] = useState<string[]>([
    "keyword",
    "dense",
    "graph",
  ]);
  if (!open || !activeList) return null;
  return (
    <DetailDialog
      open
      title={`原始排名表（${lists.length} 张）`}
      onClose={onClose}
      size="table"
    >
      <div className="diag">
        <RetrievalMethodFilter
          selected={rankMethods}
          onChange={(methods) => {
            setRankMethods(methods);
            const index = lists.findIndex((list) =>
              methods.includes(list.method),
            );
            if (index >= 0) setRankIndex(index);
          }}
        />
        {!rankMethods.length && <p>没有符合筛选条件的排名表</p>}
        <div hidden={!rankMethods.length}>
          <div
            className="grt-chips rank-tabs"
            role="tablist"
            aria-label="原始排名表"
          >
            {lists.map((list, index) =>
              rankMethods.includes(list.method) ? (
                <button
                  key={`${list.method}-${index}`}
                  type="button"
                  role="tab"
                  aria-selected={index === rankIndex}
                  className={`grt-chip${index === rankIndex ? " is-active" : ""}`}
                  onClick={() => setRankIndex(index)}
                >
                  <i className={`diag-dot method-${list.method}`} />
                  {listTabLabel(list)} <em>{list.hits.length}</em>
                </button>
              ) : null,
            )}
          </div>
          <p className="diag-part-lead">
            <strong>{listLabel(activeList)}</strong>
            <small>按这一路召回的名次排列</small>
          </p>
          <Table
            className="diag-table diag-table-compact"
            containerProps={{ className: "diag-table-wrap" }}
            stickyHeader
            empty={activeHits.length === 0}
            emptyContent="没有找到分片"
            columnCount={5}
          >
            <thead>
              <tr>
                <th>名次</th>
                <th>来源</th>
                <th>分片</th>
                <th>{RAW_SCORE_LABELS[activeList.method] ?? "原始分"}</th>
                <th title={`1 / (${rrfK} + 名次)`}>RRF 贡献</th>
              </tr>
            </thead>
            <tbody>
              {visibleRankHits.map((hit) => {
                const body = chunkOriginals[hit.chunk_id]?.content;
                return (
                  <tr key={hit.rank}>
                    <td className="num">{hit.rank}</td>
                    {/* 来源是这一片出自哪份文档；分片列是这一片的原文。 */}
                    <td className="rank-source">
                      <span className="rank-source-title" title={hit.title}>
                        {hit.title}
                      </span>
                    </td>
                    <td className="rank-chunk">
                      <span className="rank-chunk-body">
                        {body ? (
                          <span
                            className="diag-preview"
                            title={body.slice(0, 160)}
                          >
                            {body}
                          </span>
                        ) : (
                          <SkeletonBlock className="rank-preview-skeleton" />
                        )}
                        <button
                          type="button"
                          className="link-button button-sm"
                          onClick={() => setChunkOpen(hit.chunk_id)}
                        >
                          更多
                        </button>
                      </span>
                      {hit.relation_ids?.length ? (
                        <small className="diag-sub">
                          通过关系：
                          {hit.relation_ids
                            .map((id) => graphRelations.get(id) ?? id)
                            .join("；")}
                        </small>
                      ) : null}
                    </td>
                    <td className="num">{formatNumber(hit.raw_score)}</td>
                    <td className="num">
                      <RrfTerm
                        method={activeList.method}
                        rank={hit.rank}
                        k={rrfK}
                      />
                      <small className="diag-sub">
                        {formatNumber(hit.rrf, 5)}
                      </small>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <div className="diag-pagination" aria-label="排名表分页">
            <span aria-live="polite">
              {activeHits.length === 0
                ? "这张表没有找到分片"
                : `显示第 ${rankStart + 1}–${rankEnd} 名，共 ${activeHits.length} 个分片`}
            </span>
            <div className="diag-pagination-controls">
              <button
                type="button"
                disabled={visibleRankPage === 1}
                onClick={() => setRankPage((page) => Math.max(1, page - 1))}
              >
                上一页
              </button>
              <span>
                第 {visibleRankPage} / {rankPageCount} 页
              </span>
              <button
                type="button"
                disabled={visibleRankPage === rankPageCount}
                onClick={() =>
                  setRankPage((page) => Math.min(rankPageCount, page + 1))
                }
              >
                下一页
              </button>
            </div>
          </div>
          {/* 「更多」打开的原文：弹窗里再打开的内容是伴随浮窗，贴着「更多」出现。 */}
          {chunkOpen && (
            <ChunkOriginalPanel
              chunkId={chunkOpen}
              chunk={chunkOriginals[chunkOpen]}
              onClose={() => setChunkOpen(null)}
            />
          )}
        </div>
      </div>
    </DetailDialog>
  );
}
