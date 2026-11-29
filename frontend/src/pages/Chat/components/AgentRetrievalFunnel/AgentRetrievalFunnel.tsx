import { Fragment } from "react";
import { formatDuration } from "../../../../utils/format";

export function AgentRetrievalFunnel({
  stats,
  topK,
  given,
}: {
  stats: Record<string, unknown>;
  topK: unknown;
  given: number;
}) {
  const num = (value: unknown) => (typeof value === "number" ? value : 0);
  const dense = num(stats.dense_hits),
    keyword = num(stats.keyword_hits),
    graph = num(stats.graph_hits),
    fused = num(stats.fused_candidates);
  // 只被图找到、按图检索名次进重排的个数和上限；旧记录没有。
  const graphPool = num(stats.graph_pool_count),
    graphPoolSize = num(stats.graph_pool_size);
  const reranked = num(stats.reranked),
    filtered = num(stats.filtered),
    returned = num(stats.returned);
  const minScore = typeof stats.min_score === "number" ? stats.min_score : null;
  const removed = (value: number, reason: string, none: string) =>
    value > 0
      ? { text: `去掉${reason} ${value}`, removed: true }
      : { text: none, removed: false };
  const hasRerank = reranked > 0;
  const passed = hasRerank ? reranked - filtered : fused;
  const stages = [
    {
      label: graph > 0 ? "向量 + 关键词 + 图检索召回" : "向量 + 关键词召回",
      value: dense + keyword + graph,
      ...{
        text: `向量 ${dense} · 关键词 ${keyword}${graph > 0 ? ` · 图检索 ${graph}` : ""}`,
        removed: false,
      },
    },
    {
      label: "RRF 融合去重",
      value: fused,
      ...removed(dense + keyword + graph - fused, "重复", "没有重复"),
    },
    hasRerank
      ? {
          label:
            graphPool > 0
              ? `交给重排（含只被图找到的 ${graphPool}）`
              : "交给重排",
          value: reranked,
          ...removed(
            fused - reranked,
            graphPoolSize > 0 ? "超出候选上限（RRF / 图名次）" : "超出候选上限",
            "全部交给重排",
          ),
        }
      : {
          label: stats.rerank_error ? "重排失败" : "未重排",
          value: fused,
          text: "按 RRF 排序",
          removed: false,
        },
    hasRerank && minScore !== null
      ? stats.fallback_used
        ? {
            label: `相关性 ≥ ${minScore}`,
            value: passed,
            text: `全部低于阈值，兜底保留最高的 1 条（> ${stats.fallback_min_score}）`,
            removed: true,
          }
        : {
            label: `相关性 ≥ ${minScore}`,
            value: passed,
            ...removed(filtered, "低于阈值", "全部通过"),
          }
      : {
          label: "未做相关性过滤",
          value: passed,
          text: "未过滤",
          removed: false,
        },
    {
      label: "返回",
      value: returned,
      ...removed(passed - returned, "超出上限或并入同一父块", "全部返回"),
    },
    {
      label: `交给模型（top_k ${typeof topK === "number" ? topK : "—"}）`,
      value: given,
      ...removed(returned - given, "超出 top_k", "全部交给模型"),
    },
  ];
  const widest = Math.max(1, stages[0].value);
  return (
    <div className="agent-funnel-wrap">
      <div className="agent-funnel">
        {stages.map((stage) => (
          <Fragment key={stage.label}>
            <span>{stage.label}</span>
            <div className="agent-funnel-track">
              <div
                className="agent-funnel-fill"
                style={{ width: `${(stage.value * 100) / widest}%` }}
              />
            </div>
            <b>{stage.value}</b>
            <em className={stage.removed ? "removed" : ""}>{stage.text}</em>
          </Fragment>
        ))}
      </div>
      <small className="agent-funnel-time">
        耗时：召回 {formatDuration(stats.recall_ms as number)} · 重排{" "}
        {formatDuration(stats.rerank_ms as number)}
      </small>
    </div>
  );
}
