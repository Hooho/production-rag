import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { Tag } from "../../../../components/Tag/Tag";
import { formatDuration as formatMs } from "../../../../utils/format";
import { rewriteLabel } from "../../utils/evaluationVerdicts";
import { fixedParams } from "../../utils/fixedRetrievalParams";
import type { EvidenceStatusRow } from "../../types/evidenceStatus";
import type { ChunkItem } from "../../utils/retrievalChunkItem";
import { FixedSearchResults } from "../FixedSearchResults/FixedSearchResults";
import { SearchParams } from "../SearchParams/SearchParams";
import { SufficiencySteps } from "../SufficiencySteps/SufficiencySteps";

// 这批分块命中了第几个计分项（从 0 开始）：计分项所在的分片出现在某个分块（含父块扩展拼进来的分片）里就算。
function hitEvidence(items: ChunkItem[], evidenceLists: string[][]) {
  const given = new Set(
    items.flatMap((item) =>
      item.parts?.length ? item.parts : item.chunkId ? [item.chunkId] : [],
    ),
  );
  return evidenceLists.flatMap((chunkIds, index) =>
    chunkIds.some((chunkId) => given.has(chunkId)) ? [index] : [],
  );
}

// 标题行上的结果：命中了哪几个计分项，或者没命中。
function HitTag({ hits, total }: { hits: number[]; total: number }) {
  if (total === 0) return null;
  return hits.length ? (
    <Tag tone="success" dot>
      命中计分项 {hits.map((index) => index + 1).join("、")}
    </Tag>
  ) : (
    <Tag tone="danger" plain>
      没命中计分项
    </Tag>
  );
}

// 第一次检索里，一个计分项合并之后的去向：交给模型了，或者丢在哪一步（没召回 / 没进候选池 / 重排分低于阈值 / 超出返回段数）。
export function FixedRetrievalSteps({
  question,
  params,
  config,
  items,
  retryItems,
  evidenceLists,
  total,
  usedRetry,
  mergedEvidence,
  retryEvidence,
}: {
  question: EvalQuestion;
  params: string[];
  config: EvalRun["config"];
  items: ChunkItem[];
  retryItems: ChunkItem[];
  evidenceLists: string[][];
  total: number;
  usedRetry: boolean;
  mergedEvidence: EvidenceStatusRow[];
  retryEvidence?: EvidenceStatusRow[];
}) {
  const { sufficiency, retry } = question;
  const queries = question.queries ?? [];
  // 按扩展查询里的顺序排每一路（旧记录没有 query_routes 时是空的，退回只列检索词）。
  const routes = [...(question.query_routes ?? [])].sort(
    (a, b) => queries.indexOf(a.query) - queries.indexOf(b.query),
  );
  const retryQueries = retry?.queries ?? [
    ...queries,
    ...(sufficiency?.retry_query ? [sufficiency.retry_query] : []),
  ];
  return (
    <>
      {question.rewrite && (
        <div className="ag-flow-step is-block">
          <div className="ag-step-head">
            <span className="ag-tool">改写</span>
            <span>{rewriteLabel(question)}</span>
            {question.rewrite.duration_ms !== undefined &&
              question.rewrite.classifier === "llm" && (
                <Tag outline plain>
                  耗时 {formatMs(question.rewrite.duration_ms)}
                  {question.rewrite.cached ? "（缓存，当时）" : ""}
                </Tag>
              )}
          </div>
          {question.rerank_query &&
            question.rerank_query !== question.question && (
              <div className="ag-step-row">
                <span className="ag-row-label">补全后的问题</span>
                <span>{question.rerank_query}</span>
              </div>
            )}
          <div className="ag-step-row">
            <span className="ag-row-label">
              扩展查询（{queries.length} 路）
            </span>
            {routes.length ? (
              <span className="ag-muted">每一路分别检索，见下方检索</span>
            ) : (
              <div>
                <ul className="ag-query-list">
                  {queries.map((query) => (
                    <li key={query}>
                      <strong className="ag-query-title">
                        {queries.length > 1 ? "扩展查询" : "检索查询"}
                      </strong>
                      {query}
                    </li>
                  ))}
                </ul>
                {queries.length > 1 && (
                  <small className="ag-muted">
                    每一路分别检索，结果合并后再重排
                  </small>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <div className={`ag-call ${usedRetry ? "is-unused" : ""}`}>
        <div className="ag-call-head">
          <span className="ag-tool">
            {sufficiency?.retried ? "第 1 次 · " : ""}检索
          </span>
          <Tag outline plain>
            耗时 {formatMs(question.latency_ms)}
          </Tag>
          <HitTag hits={hitEvidence(items, evidenceLists)} total={total} />
          {usedRetry && (
            <Tag outline plain>
              没采用（换成了补充检索的结果）
            </Tag>
          )}
        </div>
        <SearchParams
          values={
            question.diagnostics
              ? fixedParams(config, question.diagnostics)
              : params
          }
        />
        <FixedSearchResults
          question={question}
          items={items}
          config={config}
          queries={queries}
          queryRoutes={question.query_routes}
          mergedEvidence={mergedEvidence}
        />
      </div>
      {sufficiency && <SufficiencySteps question={question} part="first" />}
      {retry && (
        <div className={`ag-call ${usedRetry ? "" : "is-unused"}`}>
          <div className="ag-call-head">
            <span className="ag-tool">第 2 次 · 补充检索</span>
            {retry.latency_ms != null && (
              <Tag outline plain>
                耗时 {formatMs(retry.latency_ms)}
              </Tag>
            )}
            <HitTag
              hits={hitEvidence(retryItems, evidenceLists)}
              total={total}
            />
            <Tag outline plain>
              {usedRetry ? "采用了" : "没变好，沿用第一次的"}
            </Tag>
          </div>
          <SearchParams
            values={
              retry.diagnostics
                ? fixedParams(config, retry.diagnostics)
                : fixedParams(config)
            }
          />
          <FixedSearchResults
            question={question}
            items={retryItems}
            config={config}
            queries={retryQueries}
            queryRoutes={retry.query_routes}
            mergedEvidence={retryEvidence}
            retrySearch
            retryQuery={sufficiency?.retry_query}
            sourcesAvailable={Boolean(retry.sources)}
          />
          {!retry.sources && (
            <p className="ag-muted">这次评测没有保存补充检索的分块。</p>
          )}
        </div>
      )}
      {sufficiency && retry && (
        <SufficiencySteps question={question} part="rest" />
      )}
    </>
  );
}
