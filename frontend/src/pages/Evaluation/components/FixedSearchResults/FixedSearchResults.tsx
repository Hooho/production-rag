import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { ChunkTabs } from "../ChunkTabs/ChunkTabs";
import { FixedEvidenceResults } from "../FixedEvidenceResults/FixedEvidenceResults";
import { FixedGraphSearch } from "../FixedGraphSearch/FixedGraphSearch";
import { FixedQueryRoutes } from "../FixedQueryRoutes/FixedQueryRoutes";
import { FixedSearchPool } from "../FixedSearchPool/FixedSearchPool";
import { FixedSourceBudget } from "../FixedSourceBudget/FixedSourceBudget";
import { evidenceChunkLists } from "../../utils/retrievalEvidenceTargets";
import type { EvidenceStatusRow } from "../../types/evidenceStatus";
import type { ChunkItem } from "../../utils/retrievalChunkItem";

export function FixedSearchResults({
  question,
  items,
  config,
  queries,
  queryRoutes,
  mergedEvidence,
  retryQuery,
  sourcesAvailable = true,
  retrySearch = false,
}: {
  question: EvalQuestion;
  items: ChunkItem[];
  config: EvalRun["config"];
  queries: string[];
  queryRoutes?: EvalQuestion["query_routes"];
  mergedEvidence?: EvidenceStatusRow[];
  retryQuery?: string | null;
  sourcesAvailable?: boolean;
  retrySearch?: boolean;
}) {
  const diagnostics = retrySearch
    ? question.retry?.diagnostics
    : question.diagnostics;
  const dc = diagnostics?.config;
  const graph = diagnostics?.graph;
  const methods = dc?.methods ?? config.methods;
  const normalSelected = methods
    ? methods.some((method) => method === "dense" || method === "keyword")
    : true;
  const graphSelected = methods ? methods.includes("graph") : Boolean(graph);
  const total = question.answerable ? evidenceChunkLists(question).length : 0;
  const routes =
    queryRoutes == null
      ? []
      : queries.map(
          (query) =>
            queryRoutes.find((route) => route.query === query) ?? {
              query,
              recalled: 0,
              kept: 0,
              evidence: [],
              best: [],
            },
        );
  return (
    <>
      {normalSelected && (
        <FixedQueryRoutes
          queryRoutes={queryRoutes}
          queries={queries}
          routes={routes}
          retryQuery={retryQuery}
          total={total}
          methods={methods}
        />
      )}
      {graphSelected && (
        <FixedGraphSearch
          diagnostics={diagnostics}
          question={question}
          retrySearch={retrySearch}
        />
      )}
      <FixedSearchPool
        diagnostics={diagnostics}
        config={config}
        normalSelected={normalSelected}
        graphSelected={graphSelected}
      />
      {graphSelected && dc && (
        <FixedSourceBudget
          dc={dc}
          reason={diagnostics?.context_relations?.reason}
        />
      )}
      {mergedEvidence && mergedEvidence.length > 0 && (
        <FixedEvidenceResults
          question={question}
          mergedEvidence={mergedEvidence}
          retrySearch={retrySearch}
        />
      )}
      {sourcesAvailable && (
        <ChunkTabs question={question} items={items} empty="过滤后没有分块。" />
      )}
    </>
  );
}
