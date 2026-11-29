import type { Dispatch, SetStateAction } from "react";
import { QuestionChunkComparison } from "../QuestionChunkComparison/QuestionChunkComparison";
import { EvidenceTargetTags } from "../EvidenceTargetTags/EvidenceTargetTags";
import { type ComponentType } from "react";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalRun } from "../../../../types/api/evalRuns";
import type { RetrievalDiagnosticsData } from "../../../../types/api/retrievalTypes";
import { formatDuration as formatMs } from "../../../../utils/format";
import { rewriteLabel } from "../../utils/evaluationVerdicts";
import { formatPercent } from "../../utils/evalMetrics";
import { formatScore } from "../../utils/evalMetrics";
import { SufficiencyReview } from "../SufficiencyReview/SufficiencyReview";
import { AnswerReview } from "../AnswerReview/AnswerReview";
import { LOST_LABELS } from "../../utils/questionStages";
import { QuestionHeading } from "../QuestionHeading/QuestionHeading";

const EVIDENCE_STATUS: Record<string, string> = {
  returned: "已返回",
  beyond_limit: "超出返回数",
  filtered_low_score: "低于阈值",
  in_pool: "候选池",
  not_in_pool: "未进重排",
  not_recalled: "未召回",
};

export function QuestionResult({
  question,
  run,
  topLimit,
  open,
  onToggle,
  expandedLeaks,
  setExpandedLeaks,
  Diagnostics,
}: {
  question: EvalQuestion;
  run: EvalRun;
  topLimit: number;
  open: boolean;
  onToggle: () => void;
  expandedLeaks: Record<string, boolean>;
  setExpandedLeaks: Dispatch<SetStateAction<Record<string, boolean>>>;
  Diagnostics: ComponentType<{ data: RetrievalDiagnosticsData }>;
}) {
  const sourceById = new Map(
    (question.sources ?? []).map((source) => [source.id, source]),
  );
  const leakedChunks = !question.answerable
    ? (question.diagnostics?.candidates ?? [])
        .filter((candidate) => candidate.status === "returned")
        .map((candidate) => ({
          candidate,
          source: candidate.source_id
            ? sourceById.get(candidate.source_id)
            : undefined,
        }))
    : [];
  return (
    <article className={`ev-question ${open ? "is-open" : ""}`}>
      <QuestionHeading question={question} open={open} onToggle={onToggle} />
      {open && (
        <div className="ev-question-body">
          {question.lost_stage && (
            <p className="ev-lost-hint">
              丢失阶段：
              <strong>{LOST_LABELS[question.lost_stage].label}</strong>。
              {LOST_LABELS[question.lost_stage].hint}
            </p>
          )}
          <div className="ev-stage-row">
            {(["pool", "top", "final"] as const).map((stage) => {
              const label =
                stage === "pool"
                  ? `召回前 ${run.config.pool_size ?? 20}`
                  : stage === "top"
                    ? `重排前 ${topLimit}`
                    : "阈值过滤后";
              return (
                <div key={stage}>
                  <span>{label}</span>
                  <strong>
                    {question.answerable
                      ? formatPercent(question.stages[stage].recall)
                      : "不适用"}
                  </strong>
                  <small>
                    {question.answerable
                      ? question.stages[stage].rank
                        ? `第 ${question.stages[stage].rank} 名`
                        : "未找到"
                      : "无标准计分项，无法计算 Recall"}
                  </small>
                </div>
              );
            })}
            {question.sufficiency && (
              <div className={question.cleared ? "is-cleared" : ""}>
                <span>最终交给模型</span>
                <strong>
                  {question.answerable
                    ? formatPercent(question.given_recall)
                    : question.cleared
                      ? "已清空"
                      : `${question.sufficiency.source_count ?? question.returned} 段`}
                </strong>
                <small>
                  {question.cleared
                    ? "判断为资料不足，来源已清空"
                    : question.sufficiency.retry_used
                      ? "用了补充检索的结果"
                      : question.sufficiency.checked
                        ? "用第一次检索的结果"
                        : "未做充分性判断"}
                  {question.answerable &&
                  question.first_given_recall !== undefined &&
                  question.first_given_recall !== null &&
                  question.first_given_recall !== question.given_recall
                    ? ` · 第一次 ${formatPercent(question.first_given_recall)}`
                    : ""}
                </small>
              </div>
            )}
            <div>
              <span>耗时</span>
              <strong>
                {formatMs(question.flow_latency_ms ?? question.latency_ms)}
              </strong>
              <small>
                {question.flow_latency_ms !== undefined &&
                question.flow_latency_ms !== null
                  ? `检索 ${formatMs(question.latency_ms)} · `
                  : ""}
                返回 {question.returned} 条来源
              </small>
            </div>
          </div>
          {!question.answerable && (
            <div
              className={`ev-leak-panel ${question.returned > 0 ? "is-leak" : "is-safe"}`}
            >
              <div className="ev-section-title">
                漏放来源
                <small>
                  {question.returned > 0
                    ? `这道题返回了 ${question.returned} 条来源，以下 chunk 被放行给回答模型`
                    : "没有返回来源，系统正确拒答"}
                </small>
              </div>
              {question.returned === 0 ? (
                <p className="ev-leak-note">
                  这道题没有来源被交给回答模型，因此不属于漏放。
                </p>
              ) : leakedChunks.length === 0 ? (
                <p className="ev-leak-note">这次没保存分块明细。</p>
              ) : (
                <div className="ev-leak-list">
                  {leakedChunks.map(({ candidate, source }) => {
                    const chunkKey = `${question.id}:${candidate.chunk_id}`;
                    const chunkExpanded = expandedLeaks[chunkKey] ?? false;
                    const chunkText = source?.text ?? candidate.preview;
                    return (
                      <div className="ev-leak-chunk" key={candidate.chunk_id}>
                        <div className="ev-leak-chunk-head">
                          <strong>{candidate.source_id ?? "—"}</strong>
                          <span>
                            {candidate.title}
                            {candidate.heading ? ` · ${candidate.heading}` : ""}
                          </span>
                          <code title={candidate.chunk_id}>
                            {candidate.chunk_id}
                          </code>
                        </div>
                        <p className={chunkExpanded ? "is-expanded" : ""}>
                          {chunkText}
                        </p>
                        <button
                          type="button"
                          className="ev-leak-toggle"
                          aria-expanded={chunkExpanded}
                          onClick={() =>
                            setExpandedLeaks((items) => ({
                              ...items,
                              [chunkKey]: !chunkExpanded,
                            }))
                          }
                        >
                          {chunkExpanded ? "收起" : "展开更多"}
                          <span aria-hidden="true">
                            {chunkExpanded ? "↑" : "↓"}
                          </span>
                        </button>
                        <div className="ev-leak-chunk-meta">
                          <span>
                            RRF 第 {candidate.rrf_rank} 名
                            {candidate.pool_via === "graph" &&
                              `（只被图找到，按图名次第 ${candidate.graph_only_rank} 进重排）`}
                          </span>
                          <span>重排第 {candidate.rerank_rank ?? "—"} 名</span>
                          <span>
                            概率 {formatScore(candidate.rerank_probability, 3)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {question.answerable && (
            <QuestionChunkComparison question={question} run={run} />
          )}
          {question.evidence.length > 0 && (
            <div className="ev-evidence-list">
              {question.evidence.map((evidence, index) => (
                <div className="ev-evidence" key={index}>
                  <strong>
                    计分项 {index + 1}：{evidence.label || `要点 ${index + 1}`}
                  </strong>
                  <EvidenceTargetTags
                    targets={evidence.targets ?? []}
                    number={index + 1}
                  />
                  <span>
                    {EVIDENCE_STATUS[evidence.status] ?? evidence.status}
                  </span>
                  <span>RRF 第 {evidence.rrf_rank ?? "—"} 名</span>
                  <span>重排第 {evidence.rerank_rank ?? "—"} 名</span>
                  <span>
                    概率 {formatScore(evidence.rerank_probability, 3)}
                  </span>
                  <span>来源 {evidence.source_id ?? "—"}</span>
                </div>
              ))}
            </div>
          )}
          <div className="ev-queries">
            <span>检索词</span>
            {question.queries.map((query) => (
              <code key={query}>{query}</code>
            ))}
            <span>重排问题</span>
            <code>{question.rerank_query}</code>
            <small>{rewriteLabel(question)}</small>
          </div>
          {question.sufficiency && (
            <SufficiencyReview
              result={question.sufficiency}
              question={question}
            />
          )}
          {question.answer !== undefined && (
            <AnswerReview question={question} />
          )}
          {question.diagnostics && (
            <details className="ev-diagnostics">
              <summary>
                检索诊断：每张排名表、RRF 贡献、重排概率和最终去向
              </summary>
              <Diagnostics data={question.diagnostics} />
            </details>
          )}
        </div>
      )}
    </article>
  );
}
