import type { EvalRun } from "../../../../types/api/evalRuns";
import { summarizeSufficiency } from "../../utils/sufficiency";

// 生成评测总览展示资料充分性判断，补充检索后的最终 chunk 单独计数，避免误读为首次检索结果。
export function SufficiencySummary({ run }: { run: EvalRun }) {
  const stats = summarizeSufficiency(run);
  if (!stats)
    return (
      <div className="ev-sufficiency-panel">
        <div className="ev-section-title">
          资料充分性<small>本次评测没有保存充分性结果</small>
        </div>
        <p className="ev-muted-note">重新跑一次才有。</p>
      </div>
    );
  const average =
    stats.retryQuestions > 0
      ? (stats.retryFinalChunks / stats.retryQuestions).toFixed(1)
      : "—";
  return (
    <section
      className="ev-sufficiency-panel"
      aria-labelledby="ev-sufficiency-title"
    >
      <div className="ev-section-title" id="ev-sufficiency-title">
        资料充分性
        <small>
          {stats.checked} / {stats.observed} 道题完成判断
        </small>
      </div>
      <div className="ev-sufficiency-grid">
        <div className="ev-sufficiency-stat is-good">
          <span>资料充分</span>
          <strong>{stats.sufficient}</strong>
          <small>现有资料可以回答</small>
        </div>
        <div className="ev-sufficiency-stat is-partial">
          <span>资料部分充分</span>
          <strong>{stats.partial}</strong>
          <small>只能回答问题的一部分</small>
        </div>
        <div className="ev-sufficiency-stat is-bad">
          <span>资料不足</span>
          <strong>{stats.insufficient}</strong>
          <small>最终应拒答</small>
        </div>
        <div className="ev-sufficiency-stat is-retry">
          <span>触发补充检索</span>
          <strong>{stats.retried}</strong>
          <small>道题追加检索</small>
        </div>
        <div className="ev-sufficiency-stat is-chunks">
          <span>补检后最终返回 chunk</span>
          <strong>{stats.retryFinalChunks}</strong>
          <small>
            {stats.retryQuestions > 0
              ? `${stats.retryQuestions} 道题合计 · 平均 ${average} 条`
              : "没有可统计的补检结果"}
          </small>
        </div>
      </div>
      {stats.observed > stats.checked && (
        <p className="ev-sufficiency-note">
          有 {stats.observed - stats.checked}{" "}
          道题没做判断（没开大模型或充分性判断）。
        </p>
      )}
    </section>
  );
}
