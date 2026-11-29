import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import { DetailButton } from "../DetailButton/DetailButton";
import type { Detail } from "../../types";

export function TraceRelationRerank({
  graph,
  setDetail,
}: {
  graph: GraphTrace;
  setDetail: (detail: Detail) => void;
}) {
  const settings = graph.settings ?? {};
  return (
    <section className="grt-step">
      <h5>
        ⑥ 候选合并与关系重排
        <DetailButton
          count={
            graph.relation_candidate_counts?.total ??
            graph.relation_candidates?.length ??
            0
          }
          onClick={() => setDetail({ kind: "relationCandidates" })}
        />
      </h5>
      <p>
        每实体保底 {settings.graph_entity_relation_quota ?? 5} 条，全局保底{" "}
        {settings.graph_global_relation_quota ?? 10} 条；去重后公共竞争，最多{" "}
        {settings.graph_relation_rerank_candidates ?? 100} 条进入重排，最多保留{" "}
        {settings.graph_relation_return_limit ?? 30} 条。
        {graph.relation_grouping?.enabled
          ? "重排达标后分组，再分轮选择。"
          : "按重排分数选择。"}
      </p>
      <ol className="grt-stages" aria-label="关系候选筛选步骤">
        <li>
          <button
            type="button"
            className="secondary-button button-sm"
            onClick={() =>
              setDetail({ kind: "relationCandidates", stage: "candidates" })
            }
          >
            <span className="grt-stage-number">1</span>召回去重{" "}
            {graph.relation_candidate_counts?.total ??
              graph.relation_candidates?.length ??
              0}{" "}
            条
          </button>
          <span className="grt-stage-arrow" aria-hidden="true">
            →
          </span>
        </li>
        <li>
          <button
            type="button"
            className="secondary-button button-sm"
            onClick={() =>
              setDetail({ kind: "relationCandidates", stage: "pool" })
            }
          >
            <span className="grt-stage-number">2</span>保底＋RRF 选入{" "}
            {graph.relation_candidate_counts?.in_pool ??
              graph.relation_candidates?.filter((row) => row.in_pool).length ??
              0}{" "}
            条
          </button>
          <span className="grt-stage-arrow" aria-hidden="true">
            →
          </span>
        </li>
        {graph.relation_grouping?.applied && (
          <li>
            <div className="grt-stage-with-note">
              <button
                type="button"
                className="secondary-button button-sm"
                onClick={() =>
                  setDetail({
                    kind: "relationCandidates",
                    stage: "eligible",
                  })
                }
              >
                <span className="grt-stage-number">3</span> 重排过线{" "}
                {graph.relation_grouping.eligible} 条
              </button>
              <small className="grt-stage-note">
                {settings.graph_relation_rerank_min_score != null
                  ? `重排分数 ≥ ${settings.graph_relation_rerank_min_score.toFixed(2)}`
                  : "重排门槛未记录"}
              </small>
            </div>
            <span className="grt-stage-arrow" aria-hidden="true">
              →
            </span>
          </li>
        )}
        <li>
          <button
            type="button"
            className="secondary-button button-sm"
            disabled={!graph.relation_grouping?.applied}
            onClick={() =>
              setDetail({ kind: "relationGrouping", dim: "group" })
            }
          >
            <span className="grt-stage-number">
              {graph.relation_grouping?.applied ? 4 : 3}
            </span>
            {graph.relation_grouping?.enabled
              ? graph.relation_grouping.applied
                ? `分为 ${graph.relation_grouping.groups} 组`
                : "关系分组 · 未应用"
              : "关系分组 · 未开启"}
          </button>
          <span className="grt-stage-arrow" aria-hidden="true">
            →
          </span>
        </li>
        <li>
          <button
            type="button"
            className="secondary-button button-sm"
            onClick={() =>
              setDetail({ kind: "relationCandidates", stage: "kept" })
            }
          >
            <span className="grt-stage-number">
              {graph.relation_grouping?.applied ? 5 : 4}
            </span>
            {graph.relation_grouping?.applied ? "分组选取" : "最终选取"}{" "}
            {graph.relation_candidate_counts?.kept ??
              graph.relation_candidates?.filter((row) => row.kept).length ??
              0}{" "}
            条
            {graph.relation_grouping?.applied
              ? ` · 覆盖 ${graph.relation_grouping.selected_groups} 组`
              : ""}
          </button>
        </li>
      </ol>
      {graph.relation_grouping?.applied && (
        <p>每组先选一条，再选第二条，每轮按重排分数排序。</p>
      )}
      {graph.relation_grouping?.enabled && !graph.relation_grouping.applied && (
        <p>关系重排未成功，本次未应用分组，按融合排名选择。</p>
      )}
      {graph.relation_rerank_error && (
        <p>关系重排未完成，已回退到融合排名：{graph.relation_rerank_error}</p>
      )}
      <p className="grt-summary">
        留下的关系不进 RRF
        融合，也不进分片重排：一边用来取出处分片，一边按预算直接放进回答上下文。
      </p>
    </section>
  );
}
