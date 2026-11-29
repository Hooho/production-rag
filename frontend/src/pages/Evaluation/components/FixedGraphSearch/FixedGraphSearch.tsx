import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { Tag } from "../../../../components/Tag/Tag";
import { GraphRetrievalTrace } from "../../../../components/RetrievalDiagnostics/components/GraphRetrievalTrace/GraphRetrievalTrace";
import {
  evidenceChunkLists,
  graphRelationFilter,
} from "../../utils/retrievalEvidenceTargets";

export function FixedGraphSearch({
  diagnostics,
  question,
  retrySearch,
}: {
  diagnostics: EvalQuestion["diagnostics"];
  question: EvalQuestion;
  retrySearch: boolean;
}) {
  const graph = diagnostics?.graph;
  const candidates = diagnostics?.candidates ?? [];
  return (
    <div className="eval-search-module eval-search-graph" aria-label="图检索">
      <header className="eval-search-module-head">
        <strong>图检索</strong>
        <span>
          {graph
            ? { ok: "已完成", skipped: "已跳过", failed: "失败" }[graph.status]
            : "未记录"}
        </span>
      </header>
      {graph ? (
        <>
          {graph.status === "ok" && (
            <>
              <p className="eval-search-summary">
                图独有召回{" "}
                {
                  candidates.filter(
                    (c) =>
                      c.retrieval_methods.length === 1 &&
                      c.retrieval_methods[0] === "graph",
                  ).length
                }{" "}
                段
              </p>
              <ul className="ag-evidence-trace">
                {evidenceChunkLists(question).map((ids, index) => {
                  const found = candidates.filter(
                    (c) =>
                      ids.includes(c.chunk_id) &&
                      c.contributions.some((x) => x.method === "graph"),
                  );
                  const relationFiltered = graphRelationFilter(
                    question,
                    index,
                    retrySearch,
                  );
                  const ranks = found.flatMap((c) =>
                    c.contributions
                      .filter((x) => x.method === "graph")
                      .map((x) => x.rank),
                  );
                  return (
                    <li
                      key={index}
                      className={
                        found.length
                          ? "is-hit"
                          : relationFiltered
                            ? "is-filtered"
                            : "is-miss"
                      }
                    >
                      <b>{found.length ? "✓" : "—"}</b>计分项 {index + 1}
                      <small>
                        {found.length
                          ? `图检索第 ${Math.min(...ranks)} 名`
                          : relationFiltered
                            ? `图关系已召回，${relationFiltered}`
                            : "图检索未召回"}
                      </small>
                      {found.some((c) => c.retrieval_methods.length === 1) && (
                        <Tag size="sm" outline plain>
                          图独有
                        </Tag>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <GraphRetrievalTrace graph={graph} />
        </>
      ) : (
        <p className="ag-muted">这次检索未保存图检索诊断，无法还原过程。</p>
      )}
    </div>
  );
}
