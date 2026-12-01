import { formatNumber } from "../../../../utils/formatNumber";
import type { DiagnosticsState } from "../../hooks/useRetrievalDiagnostics";
import type { TechnologyTagView } from "../../types";
import { RetrievalFunnel } from "../RetrievalFunnel/RetrievalFunnel";

export function RerankSection({
  state,
  TechnologyTag,
}: {
  state: DiagnosticsState;
  TechnologyTag: TechnologyTagView;
}) {
  const {
    candidates,
    config,
    graphOnly,
    graphPoolCount,
    filtered,
    passed,
    returned,
    beyondLimit,
    mergedCount,
    funnel,
    openFunnelStage,
    setCandidatesOpen,
    setReturnedOpen,
  } = state;
  return (
    <div className="diag-part">
      <ol className="intent-trace diag-process">
        <li>
          <span className="intent-trace-mark">
            <b>1</b>
          </span>
          <div>
            <strong>重排</strong>：
            {config.reranked ? (
              <>
                RRF 前 {config.rerank_candidates} 个分片
                {graphPoolCount > 0 &&
                  ` + 只被图找到的 ${graphPoolCount} 个（按图检索名次取，上限 ${config.graph_pool_size}）`}
                交给{" "}
                <TechnologyTag kind="model" variant="rerank">
                  {config.rerank_model}
                </TechnologyTag>
                重新打分，重排问题「{config.rerank_query || "当前问题"}」
              </>
            ) : config.rerank_error ? (
              <>重排失败：{config.rerank_error}，最终顺序由 RRF 决定</>
            ) : (
              <>未启用重排，最终顺序由 RRF 决定</>
            )}
            {config.reranked && (
              <small>
                交叉编码器把问题和分片放在一起逐条打分，重排概率 =
                sigmoid(logit)，最终顺序只看重排概率；调用 embedding 服务
                /v1/rerank
              </small>
            )}
          </div>
        </li>
        <li>
          <span className="intent-trace-mark">
            <b>2</b>
          </span>
          <div>
            <strong>过滤</strong>：
            {config.reranked && config.min_score !== null ? (
              <>
                重排概率低于 {formatNumber(config.min_score, 2)} 的去掉{" "}
                {filtered} 个，剩 {passed} 个分片
              </>
            ) : (
              <>
                未做相关性过滤（
                {config.rerank_error
                  ? "重排失败，没有分数"
                  : "没有重排分数或未设置阈值"}
                ）
              </>
            )}
          </div>
        </li>
        <li>
          <span className="intent-trace-mark">
            <b>3</b>
          </span>
          <div>
            <strong>返回</strong>：上限 {config.return_limit} 条来源，返回{" "}
            {returned} 条来源，交给回答模型
            {beyondLimit > 0 && (
              <small>另有 {beyondLimit} 个超过上限，没有返回</small>
            )}
            {mergedCount > 0 && (
              <small>另有 {mergedCount} 个并入父块，不单独成源</small>
            )}
          </div>
        </li>
      </ol>
      <div className="diag-section-title">检索漏斗</div>
      {config.source_selection_mode === "tokens" &&
        config.source_allocation_policy === "relations_first_v1" && (
          <p className="diag-contrib-hint">
            资料预算 {config.source_tokens_used ?? 0} /{" "}
            {config.source_token_budget ?? 0} token： 图谱关系{" "}
            {config.source_graph_relation_count ?? 0} 条、
            {config.source_graph_relation_tokens ?? 0} token； 直接原文{" "}
            {config.source_direct_tokens ?? 0} token；父子扩展{" "}
            {config.source_expansion_tokens ?? 0} token。
            关系优先交付，原文按统一重排结果选择，扩展使用余额。
          </p>
        )}
      {config.source_selection_mode === "tokens" &&
        !config.source_allocation_policy && (
          <p className="diag-contrib-hint">
            图保底 {Math.round((config.source_graph_budget_ratio ?? 0) * 100)}
            %： 上限 {config.source_graph_budget_reserved ??
              0} token，实际使用 {config.source_graph_budget_used ?? 0} token（
            图谱关系 {config.source_graph_relation_count ?? 0} 条、共{" "}
            {config.source_graph_relation_tokens ?? 0} token；只有图找到的分片{" "}
            {config.source_graph_budget_count ?? 0} 片）。
            先放关系，剩下的给只有图检索找到的分片；未用完的份额归还公共预算。
            {!config.reranked && "本次重排未成功，未启用图保底。"}
          </p>
        )}
      <RetrievalFunnel stages={funnel} onOpenStage={openFunnelStage} />
      {/* 候选明细在弹窗里看，页面上只留一个入口。 */}
      <div className="diag-fold-head">
        <button
          type="button"
          className="link-button"
          onClick={() => setCandidatesOpen(true)}
        >
          查看候选明细（{candidates.length} 个）
        </button>
        <small>
          按最终处理顺序排列；悬停查看说明
          {graphOnly > 0 ? `；只有图找到的 ${graphOnly} 个` : ""}
        </small>
      </div>
      {/* 最终过滤后留下的分片：和候选明细一样的内容，只是只列真正返回的那几个。 */}
      {returned > 0 && (
        <div className="diag-fold-head">
          <button
            type="button"
            className="link-button"
            onClick={() => setReturnedOpen(true)}
          >
            查看最终返回（{returned} 个）
          </button>
          <small>
            最终交给回答模型的分片；点开看每片从哪几路找到、分数多少
          </small>
        </div>
      )}
    </div>
  );
}
