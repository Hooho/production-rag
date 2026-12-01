import type { RetrievalCandidate } from "../../../../types/api/retrievalTypes";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../LoadingSkeleton/LoadingSkeleton";
import { formatNumber } from "../../../../utils/formatNumber";
import { sourceLocation } from "../../../../utils/sourceLocation";
import { METHOD_LABELS, RAW_SCORE_LABELS } from "../../constants";
import { RrfFormula } from "../RrfFormula/RrfFormula";

export function CandidateChunkRow({
  item,
  serial,
  body,
  relations,
  scoreKind,
  rrfK,
  fusion,
  queries,
  onOpenOriginal,
}: {
  item: RetrievalCandidate;
  serial: number;
  body?: string;
  relations?: Map<string, string>;
  scoreKind: "rrf" | "rerank";
  rrfK: number;
  fusion?: string;
  queries: string[];
  onOpenOriginal: (chunkId: string) => void;
}) {
  return (
    <tr>
      <td className="num">{serial}</td>
      {/* 分片：这一片自己的正文，正文没取到时先占位。 */}
      <td className="diag-snippet">
        <span className="diag-snippet-body">
          {body === undefined ? (
            <LoadingSkeleton
              label="正在读取分片正文"
              className="diag-body-loading"
            >
              <SkeletonBlock className="skeleton-line" />
            </LoadingSkeleton>
          ) : (
            <span className="diag-preview" title={body}>
              {body}
            </span>
          )}
          <button
            type="button"
            className="link-button button-sm"
            onClick={() => onOpenOriginal(item.chunk_id)}
          >
            原文
          </button>
        </span>
        {item.graph_quota && (
          <span
            className="diag-graph-only"
            title="RRF 名次不够进入重排，靠图检索名额补进来的"
          >
            图检索名额
          </span>
        )}
        {item.pool_via === "graph" && (
          <span
            className="diag-graph-only"
            title="只被图找到，不比 RRF 名次，按图检索的名次进重排"
          >
            按图名次 {item.graph_only_rank}
          </span>
        )}
      </td>
      {relations && (
        <td className="diag-relations">
          {(item.graph_relation_ids ?? []).length > 0 ? (
            <div className="diag-relation-list">
              {item.graph_relation_ids!.map((id) => {
                const text = relations.get(id) ?? "此条历史记录未保存关系详情";
                // 关系文本第一行是「起点 → 类型 → 终点」，后面是描述和原文引用，各占一行。
                const [head, ...rest] = text.split("\n");
                return (
                  <div className="diag-relation" key={id}>
                    <span className="diag-relation-head">{head}</span>
                    {rest.map((line, index) => (
                      <span className="diag-relation-line" key={index}>
                        {line}
                      </span>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : item.retrieval_methods.includes("graph") ? (
            "此条历史记录未保存关系关联"
          ) : (
            "—"
          )}
        </td>
      )}
      <td className="num">
        {scoreKind === "rerank" ? (
          <>
            {formatNumber(item.rerank_probability, 3)}
            {item.rerank_rank !== null ? (
              <small className="diag-sub">第 {item.rerank_rank} 名</small>
            ) : null}
          </>
        ) : (
          <>
            {formatNumber(item.rrf_score, 5)}
            <small className="diag-sub">第 {item.rrf_rank} 名</small>
            <RrfFormula
              contributions={item.contributions}
              k={rrfK}
              fusion={fusion}
            />
          </>
        )}
      </td>
      <td>
        <div className="diag-contribs">
          {item.contributions.map((contribution, index) => (
            <span
              className={`diag-contrib method-${contribution.method}`}
              key={index}
              title={`${contribution.query}\n${METHOD_LABELS[contribution.method] ?? contribution.method}第 ${contribution.rank} 名，${RAW_SCORE_LABELS[contribution.method] ?? "原始分"} ${formatNumber(contribution.raw_score)}\nRRF 贡献 1/(${rrfK}+${contribution.rank}) = ${formatNumber(contribution.rrf, 5)}`}
            >
              <i className={`diag-dot method-${contribution.method}`} />
              {METHOD_LABELS[contribution.method] ?? contribution.method}
              {contribution.method === "graph" ? (
                <em>{contribution.query.includes("实体") ? "实" : "关"}</em>
              ) : queries.length > 1 ? (
                <em>Q{queries.indexOf(contribution.query) + 1}</em>
              ) : null}
              #{contribution.rank}
              <small>{formatNumber(contribution.raw_score, 3)}</small>
            </span>
          ))}
        </div>
      </td>
      {/* 来源：这一片出自哪份文档、哪个版本、哪一页、哪一小节。 */}
      <td className="diag-source">
        <span className="diag-title">
          {item.title}
          <small className="source-location">
            {sourceLocation(item.version, item.page_start, item.heading)}
          </small>
        </span>
      </td>
    </tr>
  );
}
