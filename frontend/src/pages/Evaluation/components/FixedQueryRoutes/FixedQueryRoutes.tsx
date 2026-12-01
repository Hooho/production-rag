import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { Tag } from "../../../../components/Tag/Tag";

export function FixedQueryRoutes({
  queryRoutes,
  queries,
  routes,
  retryQuery,
  total,
  methods,
}: {
  queryRoutes?: EvalQuestion["query_routes"];
  queries: string[];
  routes: NonNullable<EvalQuestion["query_routes"]>;
  retryQuery?: string | null;
  total: number;
  methods?: string[];
}) {
  return (
    <>
      {queryRoutes == null && (
        <ul className="ag-query-list">
          {queries.map((query) => (
            <li key={query}>
              <strong className="ag-query-title">
                {query === retryQuery
                  ? "补充查询"
                  : queries.length > 1
                    ? "扩展查询"
                    : "检索查询"}
              </strong>
              {query}
            </li>
          ))}
        </ul>
      )}
      {retryQuery && queryRoutes == null && (
        <p className="ag-muted">
          这条历史记录未保存补充检索的逐路召回与过滤详情，重新评测后可查看。
        </p>
      )}
      {/* 每一路检索词分别检索（和 Agent 同一轮同时发出的几次检索对应），再合并、重排、过滤成最后的结果。 */}
      {/* 只有 1 路时不再套一层「检索」框（外面已经是检索这一步），直接列这一路。 */}
      {routes.length > 0 && (
        <div
          className={
            routes.length > 1 ? "ag-round is-parallel" : "ag-single-route"
          }
        >
          {routes.length > 1 && (
            <div className="ag-round-head">
              同时检索 {routes.length} 路
              <Tag size="sm" tone="warning">
                每路分别检索，合并后重排
              </Tag>
            </div>
          )}
          {routes.map((route, index) => (
            <div className="ag-route" key={route.query}>
              <div className="ag-call-head">
                <span className="ag-tool">第 {index + 1} 路</span>
                <Tag outline plain>
                  召回 {route.recalled} 段
                </Tag>
                <Tag outline plain>
                  留到最后 {route.kept} 段
                </Tag>
              </div>
              <div className="ag-call-query">
                <strong className="ag-query-title">
                  {route.query === retryQuery
                    ? "补充查询"
                    : routes.length > 1
                      ? "扩展查询"
                      : "检索查询"}
                </strong>
                <span>{route.query}</span>
              </div>
              {/* 这一路召回到了哪几个计分项、各排第几（向量、关键词两张排名表）。 */}
              {total > 0 && (
                <ul className="ag-evidence-trace">
                  {Array.from({ length: total }, (_, evidence) => {
                    const best = route.best.find(
                      (item) => item.evidence === evidence,
                    );
                    return route.evidence.includes(evidence) ? (
                      <li key={evidence} className="is-hit">
                        <b>✓</b>计分项 {evidence + 1}
                        <small>召回到了</small>
                        {(!methods || methods.includes("dense")) &&
                          (best?.dense ?? 0) > 0 && (
                            <Tag size="sm" tone="info" plain>
                              向量第 {best?.dense} 名
                            </Tag>
                          )}
                        {(!methods || methods.includes("keyword")) &&
                          (best?.keyword ?? 0) > 0 && (
                            <Tag size="sm" tone="warning" plain>
                              关键词第 {best?.keyword} 名
                            </Tag>
                          )}
                      </li>
                    ) : (
                      <li key={evidence} className="is-miss">
                        <b>—</b>计分项 {evidence + 1}
                        <small>这一路没召回</small>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
