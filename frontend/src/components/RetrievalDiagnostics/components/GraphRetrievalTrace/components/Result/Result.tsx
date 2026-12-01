import type {
  GraphRetrievalRelation,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../../../types/api/graphRetrievalTypes";
import { SearchText } from "../../../../../SearchText/SearchText";
import { score } from "../../formatTrace";

export function Result({
  kept,
  reason,
  extra,
  row,
  trace,
  query,
}: {
  row?: GraphRetrievalRelation;
  trace?: GraphTrace;
  kept: boolean;
  reason?: string | null;
  extra?: string;
  query?: string;
}) {
  const settings = trace?.settings;
  const minimum = settings?.graph_relation_rerank_min_score;
  const limit = settings?.graph_relation_return_limit;
  const capacity = settings?.graph_relation_rerank_candidates;
  const details: string[] = [];
  if (row && row.fusion_rank !== undefined) {
    if (
      row.rerank_score != null &&
      minimum != null &&
      !trace?.relation_rerank_error
    ) {
      details.push(
        `重排得分 ${score(row.rerank_score)} ${row.rerank_score >= minimum ? "≥" : "<"} ${score(minimum)}，${row.rerank_score >= minimum ? "已达标" : "未达标"}`,
      );
    }
    if (
      (kept || reason === "超过关系保留上限") &&
      row.rerank_rank != null &&
      limit != null &&
      row.group_round == null
    ) {
      details.push(
        `重排名次第 ${row.rerank_rank} 名，${kept ? "在保留的" : "超出保留的"}前 ${limit} 条${kept ? "内" : "上限"}`,
      );
    }
    if (reason === "超过关系重排候选上限") {
      details.push(`未被保底选入，融合排名第 ${row.fusion_rank} 名`);
      details.push(
        `重排候选池${capacity != null ? `最多 ${capacity} 条，` : "："}未参与重排`,
      );
    }
    if (row.group_round != null) {
      details.push(
        `组内第 ${row.group_round} 条 · 第 ${row.group_round} 轮 · 选择顺序第 ${row.selection_rank} 名`,
      );
      if (limit != null) details.push(`分轮选取最多保留 ${limit} 条`);
    }
    if (trace?.relation_rerank_error && kept) {
      details.push("重排未成功，按融合排名保留");
      if (limit != null)
        details.push(`融合排名第 ${row.fusion_rank} 名，最多保留 ${limit} 条`);
    }
  }
  if (row && row.fusion_rank !== undefined) {
    // 历史记录缺少 in_pool 时，只使用已有排名或最终结果判断，不推测步骤。
    const entered =
      row.in_pool ??
      (row.rerank_rank != null || kept
        ? true
        : reason === "超过关系重排候选上限"
          ? false
          : undefined);
    const detailLines = (
      <>
        {!kept && reason && reason !== "超过关系重排候选上限" && (
          <small className="grt-result-detail">
            <SearchText text={reason} query={query ?? ""} />
          </small>
        )}
        {details.map((text, index) => (
          <small className="grt-result-detail" key={index}>
            <SearchText text={text} query={query ?? ""} />
          </small>
        ))}
      </>
    );
    return (
      <div className="grt-result grt-result-steps">
        {extra && <small className="grt-result-source">{extra}</small>}
        <div>
          <span className="grt-kept">✓ 进入候选</span>
        </div>
        <div>
          <span
            className={
              entered === true
                ? "grt-kept"
                : entered === false
                  ? "grt-pool-dropped"
                  : "grt-step-muted"
            }
          >
            {entered === true
              ? "✓ 进入重排"
              : entered === false
                ? "✕ 未进入重排"
                : "— 重排状态未记录"}
          </span>
          {entered === false && detailLines}
        </div>
        <div>
          <span
            className={
              entered === false
                ? "grt-step-muted"
                : kept
                  ? "grt-kept"
                  : "grt-dropped"
            }
          >
            {entered === false
              ? "— 最终留下（未进入）"
              : kept
                ? "✓ 最终留下"
                : "✕ 最终未留下"}
          </span>
          {entered !== false && detailLines}
        </div>
      </div>
    );
  }
  return (
    <div className="grt-result">
      <span
        className={
          kept
            ? "grt-kept"
            : reason === "超过关系重排候选上限"
              ? "grt-pool-dropped"
              : "grt-dropped"
        }
      >
        {kept ? (
          `✓ 留下${extra ? ` · ${extra}` : ""}`
        ) : (
          <>
            ✕{" "}
            <SearchText
              text={
                reason === "超过关系重排候选上限"
                  ? "未进入重排候选池"
                  : reason || "去掉"
              }
              query={query ?? ""}
            />
          </>
        )}
      </span>
      {details.map((text, index) => (
        <small className="grt-result-detail" key={index}>
          <SearchText text={text} query={query ?? ""} />
        </small>
      ))}
    </div>
  );
}
