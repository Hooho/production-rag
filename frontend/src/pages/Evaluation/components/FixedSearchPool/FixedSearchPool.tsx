import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalRun } from "../../../../types/api/evalRuns";

export function FixedSearchPool({
  diagnostics,
  config,
  normalSelected,
  graphSelected,
}: {
  diagnostics: EvalQuestion["diagnostics"];
  config: EvalRun["config"];
  normalSelected: boolean;
  graphSelected: boolean;
}) {
  const dc = diagnostics?.config;
  const candidates = diagnostics?.candidates ?? [];
  return (
    <div
      className="eval-search-module eval-search-pool"
      aria-label="候选入池与重排"
    >
      <header className="eval-search-module-head">
        <strong>候选入池与重排</strong>
        <span>合并后统一处理</span>
      </header>
      <div className="eval-search-pools">
        {normalSelected && (
          <div>
            <span>融合排名入池</span>
            <strong>
              {diagnostics && candidates.some((c) => c.pool_via)
                ? candidates.filter((c) => c.pool_via === "rrf").length
                : "未记录"}
              <small> 段</small>
            </strong>
            <small>
              上限 {dc?.rerank_candidates ?? config.pool_size ?? "未记录"} 段
            </small>
          </div>
        )}
        {graphSelected && (
          <div>
            <span>{normalSelected ? "图独有额外入池" : "图候选入池"}</span>
            <strong>
              {dc?.graph_pool_count ?? "未记录"}
              <small> 段</small>
            </strong>
            <small>按图排名 · 上限 {dc?.graph_pool_size ?? "未记录"} 段</small>
          </div>
        )}
      </div>
      <div className="eval-search-flow">
        <span>{dc?.reranked === false ? "未重排" : "统一重排"}</span>
        <i>→</i>
        <span>
          {dc?.reranked === false
            ? "未做相关性过滤"
            : `相关性阈值 ${dc?.min_score ?? config.min_score ?? "未记录"}`}
        </span>
        <i>→</i>
        <span>
          {dc?.source_selection_mode === "tokens"
            ? `来源预算 ${dc.source_token_budget ?? "未记录"} token`
            : `最多返回 ${dc?.return_limit ?? config.return_limit ?? "未记录"} 段`}
        </span>
      </div>
    </div>
  );
}
