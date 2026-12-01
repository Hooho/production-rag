import type { ReactNode } from "react";
import type { RetrievalList } from "../../../../types/api/retrievalTypes";
import { formatDuration } from "../../../../utils/format";
import Table from "../../../Table/Table";
import { formatNumber } from "../../../../utils/formatNumber";
import { METHOD_LABELS } from "../../constants";

// 向量、关键词每个检索词各取前几个分片（app/storage.py search / search_keyword 的 limit）。
const RECALL_LIMITS: Record<string, number> = { dense: 12, keyword: 30 };

// 向量、关键词模块：每个检索词返回了几个分片、分数从第 1 名到最后一名。
export function TextRecall({
  method,
  textLists,
  queries,
  hitCount,
  time,
  modelLabel,
  storeLabel,
  algorithmLabel,
}: {
  method: "dense" | "keyword";
  textLists: RetrievalList[];
  queries: string[];
  hitCount: number;
  time?: number;
  modelLabel?: ReactNode;
  storeLabel: ReactNode;
  algorithmLabel?: ReactNode;
}) {
  const own = textLists.filter((list) => list.method === method);
  const limit = RECALL_LIMITS[method];
  return (
    <section className={`diag-module method-${method}`} key={method}>
      <header>
        <i className={`diag-dot method-${method}`} />
        <strong>{METHOD_LABELS[method]}</strong>
        <span>
          {hitCount} 个分片
          {time !== undefined ? ` · ${formatDuration(time)}` : ""}
        </span>
      </header>
      <small className="diag-module-desc">
        {method === "dense" ? (
          <>
            {modelLabel}
            按语义相似度取前 {limit} 个分片（不设相似度下限；embedding 服务
            /v1/embeddings → {storeLabel}
            向量检索）
          </>
        ) : (
          <>
            {algorithmLabel}
            包含检索词中任意一个词的分片，按 BM25 分数取前 {limit} 个（
            {storeLabel}
            全文检索）
          </>
        )}
      </small>
      <Table className="diag-table diag-table-compact">
        <thead>
          <tr>
            <th>序号</th>
            <th>检索词</th>
            <th>返回分片</th>
            <th>
              {method === "dense" ? "相似度" : "BM25 分数"}（第 1 名 ~
              最后一名）
            </th>
          </tr>
        </thead>
        <tbody>
          {own.map((list, index) => (
            <tr key={list.query}>
              <td className="num">{index + 1}</td>
              <td title={list.query}>
                <em className="diag-q">Q{queries.indexOf(list.query) + 1}</em>
              </td>
              <td className="num">
                {list.hits.length} /{" "}
                {method === "dense" ? limit : `最多 ${limit}`}
              </td>
              <td className="num">
                {list.hits.length
                  ? `${formatNumber(list.hits[0].raw_score, 2)} ~ ${formatNumber(list.hits[list.hits.length - 1].raw_score, 2)}`
                  : "没有找到"}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {method === "keyword" && own.some((list) => list.hits.length < limit) && (
        <small className="diag-module-desc">
          不满 {limit} 个：包含这些词的分片只有这么多
        </small>
      )}
    </section>
  );
}
