import type { RetrievalCandidate } from "../../../../types/api/retrievalTypes";
import { formatNumber } from "../../../../utils/formatNumber";
import { sourceLocation } from "../../../../utils/sourceLocation";
import { METHOD_LABELS, RAW_SCORE_LABELS, STATUS_INFO } from "../../constants";
import { shortChunkId } from "../../utils/shortChunkId";
import { RrfFormula } from "../RrfFormula/RrfFormula";

export function CandidateRow({
  onOpenOriginal,
  serial,
  item,
  minScore,
  queries,
  relations,
  rrfK = 60,
  fusion,
}: {
  onOpenOriginal: (chunkId: string) => void;
  serial: number;
  item: RetrievalCandidate;
  minScore: number | null;
  queries: string[];
  relations?: Map<string, string>;
  rrfK?: number;
  fusion?: string;
}) {
  const graphOnly =
    item.retrieval_methods.length === 1 &&
    item.retrieval_methods[0] === "graph";
  const linked = (item.graph_relation_ids ?? [])
    .map((id) => relations?.get(id) ?? id)
    .join("\n");
  const status = item.merged
    ? STATUS_INFO.merged
    : (STATUS_INFO[item.status] ?? STATUS_INFO.in_pool);
  const probability = item.rerank_probability;
  const passes =
    probability !== null && minScore !== null && probability >= minScore;
  return (
    <tr className={`diag-row status-${item.merged ? "merged" : item.status}`}>
      <td className="num">{serial}</td>
      <td>
        <span
          className={`diag-status status-${item.merged ? "merged" : item.status}`}
          title={status.hint}
        >
          <b aria-hidden="true">
            <svg
              viewBox="0 0 16 16"
              width="10"
              height="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {status.icon === "✓" ? (
                <path d="m3 8 3 3 7-7" />
              ) : status.icon === "⇢" ? (
                <path d="M3 8h10m-4-4 4 4-4 4" />
              ) : status.icon === "✕" ? (
                <path d="m4 4 8 8m0-8-8 8" />
              ) : status.icon === "…" ? (
                <g fill="currentColor" stroke="none">
                  <circle cx="3" cy="8" r="1.3" />
                  <circle cx="8" cy="8" r="1.3" />
                  <circle cx="13" cy="8" r="1.3" />
                </g>
              ) : status.icon === "·" ? (
                <circle
                  cx="8"
                  cy="8"
                  r="1.5"
                  fill="currentColor"
                  stroke="none"
                />
              ) : (
                <path d="M3 8h10" />
              )}
            </svg>
          </b>
          {status.label}
        </span>
      </td>
      <td className="num">{item.source_id ?? "—"}</td>
      <td className="diag-snippet">
        <span className="diag-title">
          {item.title}
          <small className="source-location">
            {sourceLocation(item.version, item.page_start, item.heading)}
          </small>
        </span>
        <span className="diag-preview" title={item.preview}>
          {item.preview}
        </span>
        <button
          type="button"
          className="link-button button-sm"
          title="查看分片原文"
          onClick={() => onOpenOriginal(item.chunk_id)}
        >
          {shortChunkId(item.chunk_id)}
        </button>
        {graphOnly && (
          <span className="diag-graph-only" title={`通过关系找到：\n${linked}`}>
            只有图找到
          </span>
        )}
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
      <td>
        <div className="diag-contribs">
          {/* 具体含义在上方说明中举例，表格保持短标签以便比较多条贡献。 */}
          {item.contributions.map((contribution, index) => (
            <span
              className={`diag-contrib method-${contribution.method}`}
              key={index}
              title={`${contribution.method === "graph" ? "排名表" : "检索词"}：${contribution.query}\n${METHOD_LABELS[contribution.method] ?? contribution.method}第 ${contribution.rank} 名，${RAW_SCORE_LABELS[contribution.method] ?? "原始分"} ${formatNumber(contribution.raw_score)}\nRRF 贡献 1/(${rrfK}+${contribution.rank}) = ${formatNumber(contribution.rrf, 5)}${contribution.method === "graph" && linked ? `\n通过关系：\n${linked}` : ""}`}
            >
              <i className={`diag-dot method-${contribution.method}`} />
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
      <td className="num">
        {formatNumber(item.rrf_score, 5)}
        <small className="diag-sub">第 {item.rrf_rank} 名</small>
        <RrfFormula
          contributions={item.contributions}
          k={rrfK}
          fusion={fusion}
        />
      </td>
      <td className="num">
        {formatNumber(item.rerank_logit, 3)}
        {item.rerank_rank !== null ? (
          <small className="diag-sub">第 {item.rerank_rank} 名</small>
        ) : null}
      </td>
      <td>
        {probability === null ? (
          <span className="diag-muted">未打分</span>
        ) : (
          <div
            className="diag-meter"
            title={`相关概率 ${formatNumber(probability)}${minScore === null ? "" : `，阈值 ${minScore}`}`}
          >
            <div className="diag-meter-track">
              <div
                className={`diag-meter-fill ${passes ? "is-pass" : "is-fail"}`}
                style={{ width: `${probability * 100}%` }}
              />
              {minScore !== null && (
                <div
                  className="diag-meter-threshold"
                  style={{ left: `${minScore * 100}%` }}
                />
              )}
            </div>
            <span className="num">{formatNumber(probability, 3)}</span>
          </div>
        )}
      </td>
    </tr>
  );
}
