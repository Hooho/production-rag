import { useEffect, useState } from "react";
import type { RetrievalCandidate } from "../../../../types/api/retrievalTypes";
import { ChunkOriginalPanel } from "../../../ChunkOriginalPanel/ChunkOriginalPanel";
import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import Table from "../../../Table/Table";
import { DIAGNOSTICS_PAGE_SIZE } from "../../constants";
import { CandidateRow } from "../CandidateRow/CandidateRow";
import { RetrievalMethodFilter } from "../RetrievalMethodFilter/RetrievalMethodFilter";

// 候选明细弹窗：一组候选分片的完整表格（去向、来源、召回贡献、RRF、重排分数），
// 可按召回方式筛选、分页查看。
// 「查看候选明细」和「查看最终返回」两处共用：内容一样，只是列出的候选不同。
export function CandidateDetailDialog({
  open,
  title,
  candidates,
  minScore,
  queries,
  relations,
  showGraph,
  resetKey,
  rrfK = 60,
  fusion,
  onClose,
}: {
  open: boolean;
  title: string;
  candidates: RetrievalCandidate[];
  minScore: number | null;
  queries: string[];
  relations: Map<string, string>;
  showGraph: boolean;
  // 检索问题变了就回到第一页：同一批候选换了打分，旧页码对不上。
  resetKey: string;
  // RRF 的常数和融合方式：算式要按这次实际用的参数写出来。
  rrfK?: number;
  fusion?: string;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [chunkOpen, setChunkOpen] = useState<string | null>(null);
  const [selectedMethods, setSelectedMethods] = useState<string[]>([
    "keyword",
    "dense",
    "graph",
  ]);
  const filtered = candidates.filter((item) =>
    item.retrieval_methods.some((method) => selectedMethods.includes(method)),
  );
  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / DIAGNOSTICS_PAGE_SIZE),
  );
  const visiblePage = Math.min(page, pageCount);
  const pageStart = (visiblePage - 1) * DIAGNOSTICS_PAGE_SIZE;
  const pageEnd = Math.min(pageStart + DIAGNOSTICS_PAGE_SIZE, filtered.length);
  const visible = filtered.slice(pageStart, pageEnd);
  // 候选数量、过滤方式或检索问题变化时回到第一页，避免复用旧页码后看到空白明细。
  useEffect(() => {
    setPage(1);
  }, [candidates.length, selectedMethods, resetKey]);
  return (
    <DetailDialog open={open} title={title} onClose={onClose} size="table">
      {/* 弹窗不在 .diag 下面：自己带上，表格颜色变量才对。 */}
      <div className="diag">
        <RetrievalMethodFilter
          selected={selectedMethods}
          onChange={(methods) => {
            setSelectedMethods(methods);
            setPage(1);
          }}
        />
        <div className="diag-legend">
          <span>
            <i className="diag-dot method-dense" />
            向量召回
          </span>
          <span>
            <i className="diag-dot method-keyword" />
            关键词召回（BM25）
          </span>
          {showGraph && (
            <span>
              <i className="diag-dot method-graph" />
              图检索
            </span>
          )}
          <span>
            <i className="diag-threshold-sample" />
            相关性阈值
          </span>
        </div>
        <p className="diag-contrib-hint">
          召回贡献的写法，例如 <code>Q1 #6 0.700</code>：<code>Q1</code> 是第 1
          个检索词「{queries[0] ?? "—"}」，<code>#6</code> 是在这一路召回里排第
          6 名，<code>0.700</code> 是这一路的原始分数
        </p>
        <p className="diag-scroll-hint">表格可左右滑动查看分数</p>
        <Table
          containerProps={{ className: "diag-table-wrap" }}
          className="diag-table diag-candidates"
        >
          <thead>
            <tr>
              <th>序号</th>
              <th>去向</th>
              <th>来源</th>
              <th>分片</th>
              <th title="每张排名表中的名次、原始分数，以及贡献的 RRF 分">
                召回贡献
              </th>
              <th title={`RRF 得分 = Σ 1 / (${rrfK} + 名次)`}>RRF 分 / 名次</th>
              <th title="重排模型原始输出与重排后名次">重排 logit / 名次</th>
              <th title="sigmoid(logit)，与阈值比较">重排概率</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8}>没有符合筛选条件的分片</td>
              </tr>
            )}

            {visible.map((item, index) => (
              <CandidateRow
                onOpenOriginal={setChunkOpen}
                serial={pageStart + index + 1}
                item={item}
                minScore={minScore}
                queries={queries}
                relations={relations}
                rrfK={rrfK}
                fusion={fusion}
                key={item.chunk_id + item.rrf_rank}
              />
            ))}
          </tbody>
        </Table>
        {candidates.length > 0 ? (
          <div className="diag-pagination" aria-label="候选明细分页">
            <span aria-live="polite">
              显示第 {filtered.length ? pageStart + 1 : 0}–{pageEnd} 条，共{" "}
              {filtered.length} 条
            </span>
            <div className="diag-pagination-controls">
              <button
                type="button"
                disabled={visiblePage === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                上一页
              </button>
              <span>
                第 {visiblePage} / {pageCount} 页
              </span>
              <button
                type="button"
                disabled={visiblePage === pageCount}
                onClick={() =>
                  setPage((value) => Math.min(pageCount, value + 1))
                }
              >
                下一页
              </button>
            </div>
          </div>
        ) : (
          <p className="diag-page-summary">暂无候选明细</p>
        )}
        {chunkOpen && (
          <ChunkOriginalPanel
            chunkId={chunkOpen}
            onClose={() => setChunkOpen(null)}
          />
        )}
      </div>
    </DetailDialog>
  );
}

// 单个候选的一行：去向、召回贡献、RRF、重排 logit 与带阈值刻度的概率条。
