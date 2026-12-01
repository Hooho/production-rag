import type {
  EvalQuestion,
  EvalSufficiency,
} from "../../../../types/api/evalQuestions";
import { formatPercent } from "../../utils/evalMetrics";
import { SUFFICIENCY_LABELS } from "../../utils/sufficiency";
import { sufficiencyMissingText } from "../../utils/sufficiency";

// 逐题展示充分性判断的原始结论，重点标明是否补检以及补检后实际交给回答模型的 chunk 数。
export function SufficiencyReview({
  result,
  question,
}: {
  result: EvalSufficiency;
  question?: EvalQuestion;
}) {
  if (!result.checked)
    return (
      <div className="ev-sufficiency-detail is-unchecked">
        <div className="ev-section-title">
          资料充分性<small>未调用判断模型</small>
        </div>
        <p>本题未执行资料充分性判断，沿用检索结果。</p>
      </div>
    );
  const verdict = result.verdict;
  const missing = sufficiencyMissingText(result.missing);
  return (
    <div className={`ev-sufficiency-detail is-${verdict ?? "unchecked"}`}>
      <div className="ev-section-title">
        资料充分性
        <small>
          和线上同一套判断{result.calls ? ` · 判断 ${result.calls} 次` : ""}
        </small>
      </div>
      <div className="ev-sufficiency-detail-grid">
        <div>
          <span>判断结论</span>
          <strong>{verdict ? SUFFICIENCY_LABELS[verdict] : "未判定"}</strong>
        </div>
        <div>
          <span>补充检索</span>
          <strong>{result.retried ? "已触发" : "未触发"}</strong>
          <small>
            {result.retry_query
              ? `检索词：${result.retry_query}`
              : "第一次检索后未追加检索"}
            {question?.retry
              ? ` · 返回 ${question.retry.returned} 段${question.answerable ? `，命中 ${formatPercent(question.retry.given_recall)}` : ""} · ${question.retry.used ? "采用了" : "没变好，沿用第一次的"}`
              : ""}
          </small>
        </div>
        <div>
          <span>最终返回 chunk</span>
          <strong>{result.source_count ?? "—"}</strong>
          <small>
            {result.refused
              ? "资料不足，来源已清空并拒答"
              : "交给回答模型的最终来源数量"}
          </small>
        </div>
      </div>
      {missing && <p className="ev-sufficiency-missing">缺少：{missing}</p>}
    </div>
  );
}
