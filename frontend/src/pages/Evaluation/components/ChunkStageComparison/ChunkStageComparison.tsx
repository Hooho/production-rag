import type { EvalRun } from "../../../../types/api/evalRuns";
import { summarizeChunkStages } from "../../utils/chunkStages";
import styles from "./ChunkStageComparison.module.css";

// 总览直接对照预设计分项和返回 chunk，避免用题目数的漏斗掩盖“返回了什么、命中了多少”这个核心问题。
export function ChunkStageComparison({ run }: { run: EvalRun }) {
  const stats = summarizeChunkStages(run);
  if (!stats)
    return <p className="ev-muted-note">本次评测没有保存逐题 chunk 明细。</p>;
  return (
    <div className={styles["ev-chunk-comparison"]}>
      <div className={styles["ev-chunk-reference"]}>
        <span>预设计分项对应 chunk</span>
        <strong>{stats.expectedChunks}</strong>
        <small>
          {stats.evidenceTotal} 个计分项按 chunk 去重 ·{" "}
          {stats.answerableQuestions} 道可回答题
        </small>
      </div>
      <div
        className={styles["ev-chunk-table"]}
        role="table"
        aria-label="预设计分项与实际返回 chunk 对比"
      >
        <div
          className={`${styles["ev-chunk-table-row"]} ${styles["is-header"]}`}
          role="row"
        >
          <span>阶段</span>
          <span>返回 chunk</span>
          <span>本次包含chunk / 预设正确chunk</span>
          <span>其他 chunk</span>
        </div>
        {stats.rows.map((row) => (
          <div
            className={styles["ev-chunk-table-row"]}
            role="row"
            key={row.key}
          >
            <span>{row.label}</span>
            {row.enabled ? (
              <>
                <strong>{row.returned}</strong>
                <strong className="is-hit">
                  {row.hits} / {stats.expectedChunks}
                </strong>
                <strong className="is-other">
                  {Math.max(0, row.returned - row.hits)}
                </strong>
              </>
            ) : (
              <strong className={styles["ev-chunk-disabled"]}>未启用</strong>
            )}
          </div>
        ))}
      </div>
      <p className={styles["ev-chunk-comparison-note"]}>
        融合召回 = 进重排前的全部候选。
      </p>
    </div>
  );
}
