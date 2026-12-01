import Table from "../../../Table/Table";
import { GraphRetrievalTrace } from "../GraphRetrievalTrace/GraphRetrievalTrace";
import { formatDuration } from "../../../../utils/format";
import type { DiagnosticsState } from "../../hooks/useRetrievalDiagnostics";
import type { TechnologyTagView } from "../../types";
import { METHOD_LABELS } from "../../constants";
import { comboName } from "../../utils/comboLabels";
import { TextRecall } from "../TextRecall/TextRecall";

export function RecallSection({
  state,
  embeddingModel,
  TechnologyTag,
}: {
  state: DiagnosticsState;
  embeddingModel?: string;
  TechnologyTag: TechnologyTagView;
}) {
  const {
    candidates,
    lists,
    config,
    timings,
    graph,
    contextRelations,
    placedRelations,
    totalHits,
    hitsByMethod,
    graphOnly,
    graphOnlyOutOfPool,
    combos,
    rerankPool,
    poolBreakdown,
    graphPoolCount,
    graphPoolMode,
    queries,
    methods,
    textLists,
    graphLists,
    setRankOpen,
    setComboOpen,
    setPoolOpen,
    setRelationsOpen,
  } = state;
  // 原始排名表在弹窗里看，页面上只留一个入口。
  const rankingTables = (
    <div className="diag-fold-head">
      <button
        type="button"
        className="link-button"
        onClick={() => setRankOpen(true)}
      >
        原始排名表（{lists.length} 张）
      </button>
      <small>
        每个检索词 × 向量 / 关键词各一张
        {graphLists.length ? "，图检索按实体、关系各一张" : ""}
        ；点开看每张表的分片排名
      </small>
    </div>
  );

  const comboOrder = [
    "dense+keyword+graph",
    "dense+keyword",
    "dense+graph",
    "keyword+graph",
    "dense",
    "keyword",
    "graph",
  ];
  // 新记录里只被图找到的分片不参加 RRF 排名，单独一条线显示，融合的组合表里不再列「只有图检索」。
  const splitGraphOnly = graphPoolMode && graphOnly > 0;
  const fusionCombos = comboOrder.filter(
    (key) => combos.has(key) && !(splitGraphOnly && key === "graph"),
  );
  return (
    <div className="diag-part">
      <p className="diag-part-lead">
        <strong>
          {queries.length} 个检索词 ×{" "}
          {textLists.length > 0
            ? methods
                .filter((method) => method !== "graph")
                .map((method) => METHOD_LABELS[method] ?? method)
                .join(" + ")
            : "—"}{" "}
          = {textLists.length} 张排名表
          {graph
            ? `，图检索 ${graphLists.length} 张（实体 / 关系）`
            : ""}，共 {lists.length} 张
        </strong>
        <small>
          {graph ? "三" : "两"}路共返回 {totalHits}{" "}
          个分片（同一分片被多路或多个检索词找到时重复计数），去重后{" "}
          {candidates.length} 个
        </small>
        {queries.map((query, index) => (
          <small key={query} className="diag-process-query">
            <em>Q{index + 1}</em>
            {query}
          </small>
        ))}
      </p>
      <div className="diag-modules">
        {methods.includes("dense") && (
          <TextRecall
            method="dense"
            textLists={textLists}
            queries={queries}
            hitCount={hitsByMethod.dense ?? 0}
            time={timings.dense_ms}
            storeLabel={<TechnologyTag kind="store">Milvus</TechnologyTag>}
            modelLabel={
              <TechnologyTag kind="model" variant="embedding">
                {embeddingModel || "向量模型"}
              </TechnologyTag>
            }
          />
        )}
        {methods.includes("keyword") && (
          <TextRecall
            method="keyword"
            textLists={textLists}
            queries={queries}
            hitCount={hitsByMethod.keyword ?? 0}
            time={timings.keyword_ms}
            storeLabel={<TechnologyTag kind="store">Milvus</TechnologyTag>}
            algorithmLabel={<TechnologyTag kind="algo">BM25</TechnologyTag>}
          />
        )}
        {graph && (
          <section className="diag-module diag-module-wide method-graph">
            <header>
              <i className="diag-dot method-graph" />
              <strong>图检索</strong>
              <span>
                {graph.status === "ok"
                  ? `${graph.counts?.chunks ?? 0} 个分片`
                  : graph.status === "skipped"
                    ? "没有走图检索"
                    : "失败"}
                {timings.graph_ms
                  ? ` · ${formatDuration(timings.graph_ms)}`
                  : ""}
              </span>
            </header>
            <small className="diag-module-desc">
              提关键词 →{" "}
              <TechnologyTag kind="model" variant="embedding">
                {embeddingModel || "向量模型"}
              </TechnologyTag>
              按名字、关系描述找相似（
              <TechnologyTag kind="store">Milvus</TechnologyTag>
              ）→ 取出处分片（一跳）
              {graph.scope.length > 0
                ? `；范围：${graph.scope.map((item) => `${item.title} v${item.number}`).join(" · ")}`
                : ""}
            </small>
            <GraphRetrievalTrace graph={graph} />
          </section>
        )}
      </div>
      {/* 召回之后分三条线（app/tools/search.py）：
          ① RRF 融合：向量、关键词找到的分片按名次合并，图也找到的加上图的名次分，前 rerank_candidates 个进重排；
          ② 只被图找到的分片：不比 RRF 名次，按图检索的名次取前 graph_pool_size 个直接进重排；
          ③ 图谱关系：不进融合，也不进分片重排，按预算直接放进回答上下文。
          旧记录（图检索名额 graph_quota）里图独有分片也比 RRF 名次，仍按一张表显示。 */}
      <div className="diag-fusion">
        <p className="diag-part-lead">
          <strong>
            融合：<TechnologyTag kind="algo">RRF</TechnologyTag>（k=
            {config.rrf_k}
            ）按名次合并，
            {splitGraphOnly
              ? `${candidates.length - graphOnly} 个分片（向量、关键词找到的；图也找到的加上图的名次分），前 ${config.rerank_candidates} 个进入重排`
              : `${candidates.length} 个分片，前 ${config.rerank_candidates} 个进入重排`}
          </strong>
          <small>
            得分 = Σ 1 / ({config.rrf_k} +
            名次)，只看名次不看原始分数；被多路找到的分片更靠前
          </small>
        </p>
        {fusionCombos.length > 0 && (
          <Table className="diag-table diag-table-compact diag-combo">
            <thead>
              <tr>
                <th>序号</th>
                <th>被哪几路找到</th>
                <th title="点分片数量，看这一组具体是哪些分片">分片</th>
              </tr>
            </thead>
            <tbody>
              {fusionCombos.map((key, index) => {
                const group = combos.get(key) ?? [];
                return (
                  <tr
                    key={key}
                    className={key === "graph" ? "is-graph-only" : ""}
                  >
                    <td className="num">{index + 1}</td>
                    <td>{comboName(key)}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="link-button"
                        title={`点开看这 ${group.length} 个分片`}
                        onClick={() => setComboOpen(key)}
                      >
                        {group.length}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {rankingTables}
      </div>
      {splitGraphOnly && (
        <div className="diag-fusion">
          <p className="diag-part-lead">
            <strong>
              只被图找到的：{graphOnly} 个分片不比 RRF 名次，按图检索的名次取前{" "}
              {config.graph_pool_size} 个直接进入重排
            </strong>
            <small>
              图只有一张排名表，向量、关键词每个检索词各一张，只被图找到的分片
              RRF 分天生低，所以单独走这条线
            </small>
          </p>
          <div className="diag-fold-head">
            <button
              type="button"
              className="link-button"
              onClick={() => setComboOpen("graph")}
            >
              只被图找到的 {graphOnly} 个
            </button>
            <small>
              进入重排 {graphPoolCount} 个
              {graphOnlyOutOfPool > 0
                ? `，超过上限没进 ${graphOnlyOutOfPool} 个`
                : ""}
              ；点开看按图名次的顺序
            </small>
          </div>
        </div>
      )}
      {/* 两条线在这里汇合：交给重排的候选池。没做重排就没有这一批，入口不显示。 */}
      {config.reranked && rerankPool.length > 0 && (
        <div className="diag-fold-head">
          <button
            type="button"
            className="link-button"
            onClick={() => setPoolOpen(true)}
          >
            交给重排的 {rerankPool.length} 个
          </button>
          <small>{poolBreakdown}；点开看每片是哪几路找到的、各路排第几</small>
        </div>
      )}
      {contextRelations && contextRelations.items.length > 0 && (
        <div className="diag-fusion">
          <p className="diag-part-lead">
            <strong>
              图谱关系：不进融合，也不进分片重排，直接放入回答上下文
            </strong>
          </p>
          <div className="diag-fold-head">
            <button
              type="button"
              className="link-button"
              onClick={() => setRelationsOpen(true)}
            >
              图检索留下的关系 {contextRelations.items.length} 条
            </button>
            <small>
              {contextRelations.reason
                ? `用来找分片；没有放进上下文：${contextRelations.reason}`
                : `按预算放入上下文 ${placedRelations} 条，额度不够没放 ${contextRelations.items.length - placedRelations} 条。点开看每条关系`}
            </small>
          </div>
        </div>
      )}
    </div>
  );
}
