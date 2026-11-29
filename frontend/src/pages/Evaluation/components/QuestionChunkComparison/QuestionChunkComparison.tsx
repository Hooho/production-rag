import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { EvidenceTargetTags } from "../EvidenceTargetTags/EvidenceTargetTags";
import { stageCandidates, type ChunkStage } from "../../utils/chunkStages";
import styles from "./QuestionChunkComparison.module.css";

// 逐题展示预设计分项、各阶段返回的 chunk 以及命中/其他状态，帮助用户直接判断丢失发生在哪一环。
export function QuestionChunkComparison({
  question,
  run,
}: {
  question: EvalQuestion;
  run: EvalRun;
}) {
  if (!question.diagnostics)
    return <p className="ev-muted-note">这次没保存分块明细。</p>;
  const poolSize =
    run.config.pool_size ?? question.diagnostics.config.rerank_candidates ?? 20;
  const returnLimit =
    run.config.return_limit ?? question.diagnostics.config.return_limit ?? 6;
  const stages: { key: ChunkStage; label: string }[] = [
    { key: "pool", label: `候选池 · 前 ${poolSize}` },
    { key: "top", label: `重排 · 前 ${returnLimit}` },
    { key: "final", label: "最终来源" },
  ];
  const expectedIds = new Set(
    question.evidence
      .map((evidence) => evidence.chunk_id)
      .filter((chunkId): chunkId is string => Boolean(chunkId)),
  );
  return (
    <div className={styles["ev-question-chunk-comparison"]}>
      <div className="ev-section-title">
        chunk 命中对比
        <small>绿色为包含预设计分项的 chunk，灰色为其他返回 chunk</small>
      </div>
      <div className={styles["ev-chunk-detail-grid"]}>
        <div
          className={`${styles["ev-chunk-detail-column"]} ${styles["is-reference"]}`}
        >
          <div className={styles["ev-chunk-detail-heading"]}>
            <strong>预设正确计分项</strong>
            <span>{question.evidence.length}</span>
          </div>
          <div className={styles["ev-chunk-detail-list"]}>
            {question.evidence.map((evidence, index) => (
              <div
                className={`${styles["ev-chunk-detail-item"]} ${styles["is-reference"]}`}
                key={`${evidence.chunk_id ?? "evidence"}-${index}`}
              >
                <span>
                  计分项 {index + 1}：{evidence.label || `要点 ${index + 1}`}
                </span>
                <EvidenceTargetTags
                  targets={evidence.targets ?? []}
                  number={index + 1}
                />
              </div>
            ))}
          </div>
        </div>
        {stages.map((stage) => {
          const candidates = stageCandidates(
            question,
            stage.key,
            poolSize,
            returnLimit,
          );
          return (
            <div className={styles["ev-chunk-detail-column"]} key={stage.key}>
              <div className={styles["ev-chunk-detail-heading"]}>
                <strong>{stage.label}</strong>
                <span>{candidates.length}</span>
              </div>
              <div className={styles["ev-chunk-detail-list"]}>
                {candidates.length === 0 ? (
                  <p className="ev-muted-note">没有返回 chunk</p>
                ) : (
                  candidates.map((candidate) => {
                    const isCorrect = expectedIds.has(candidate.chunk_id);
                    return (
                      <div
                        className={`${styles["ev-chunk-detail-item"]} ${isCorrect ? styles["is-correct"] : styles["is-other"]}`}
                        key={`${stage.key}-${candidate.chunk_id}`}
                      >
                        <div>
                          <span>{isCorrect ? "✓ 包含计分项" : "其他"}</span>
                          <code title={candidate.chunk_id}>
                            {candidate.chunk_id}
                          </code>
                        </div>
                        <p>{candidate.preview}</p>
                        <small>
                          RRF {candidate.rrf_rank}
                          {candidate.pool_via === "graph"
                            ? ` · 图名次 ${candidate.graph_only_rank}`
                            : ""}{" "}
                          · 重排 {candidate.rerank_rank ?? "—"}
                          {stage.key === "final"
                            ? ` · ${candidate.source_id ?? "未编号"}`
                            : ""}
                        </small>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
