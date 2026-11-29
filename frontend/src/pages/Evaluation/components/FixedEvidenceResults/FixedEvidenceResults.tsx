import { Tag } from "../../../../components/Tag/Tag";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { filteredRankingText } from "../../utils/newEvidenceHits";
import type { EvidenceStatusRow } from "../../types/evidenceStatus";
import { evidenceChunkLists } from "../../utils/retrievalEvidenceTargets";

export function FixedEvidenceResults({
  question,
  mergedEvidence,
  retrySearch,
}: {
  question: EvalQuestion;
  mergedEvidence: EvidenceStatusRow[];
  retrySearch: boolean;
}) {
  const candidates =
    (retrySearch ? question.retry?.diagnostics : question.diagnostics)
      ?.candidates ?? [];
  const targets = evidenceChunkLists(question);
  return (
    <div className="eval-search-module eval-search-results">
      <header className="eval-search-module-head">
        <strong>最终计分项去向</strong>
        <span>{mergedEvidence.length} 个计分项</span>
      </header>
      <ul
        className="ag-evidence-trace ag-merge-evidence"
        aria-label="合并过滤后的计分项命中情况"
      >
        {mergedEvidence.map((row, index) => (
          <li key={index}>
            <span
              className={`ag-evidence-name ${row.tone === "danger" || row.tone === "neutral" ? "is-missed" : ""}`}
            >
              计分项 {index + 1}
            </span>
            {!retrySearch &&
              (() => {
                const ids = targets[index] ?? [];
                const found = candidates.filter((c) =>
                  ids.includes(c.chunk_id),
                );
                return (
                  <>
                    {found.some((c) => c.pool_via === "rrf") && (
                      <Tag size="sm" outline plain>
                        融合排名入池
                      </Tag>
                    )}
                    {found.some((c) => c.pool_via === "graph") && (
                      <Tag size="sm" outline plain>
                        图独有额外入池
                      </Tag>
                    )}
                    {found.some((c) => c.graph_budget_guaranteed) && (
                      <Tag size="sm" outline plain>
                        图保底入选
                      </Tag>
                    )}
                  </>
                );
              })()}
            {(row.matches ?? [row]).map((match) => (
              <span className="ag-evidence-match" key={match.label}>
                <Tag
                  tone={match.tone}
                  hue={match.hue}
                  size="sm"
                  outline={match.dashed}
                  className={match.dashed ? "is-dashed" : undefined}
                >
                  {match.label}
                </Tag>
                {match.detail && <small>{match.detail}</small>}
                {match.tone === "danger" &&
                  (() => {
                    const fixed = retrySearch
                      ? question.retry?.evidence?.[index]
                      : question.evidence[index];
                    const ids = targets[index] ?? [];
                    const candidates = !retrySearch
                      ? question.diagnostics?.candidates.filter((candidate) =>
                          ids.includes(candidate.chunk_id),
                        )
                      : undefined;
                    const text = filteredRankingText(
                      candidates?.length ? candidates : fixed ? [fixed] : [],
                    );
                    return text ? <small>{text}</small> : null;
                  })()}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
