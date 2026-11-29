import type { ReactNode } from "react";
import type { GraphReviewReport } from "../../../../../../types/api/graphReviews";

export function ReviewJudgmentSummary({
  report,
  scannedOnly,
  judged,
  failed,
  toJudge,
  judging,
  busy,
  starting,
  judgeActions,
  onStartJudge,
  openText,
}: {
  report: GraphReviewReport;
  scannedOnly: boolean;
  judged: number;
  failed: number;
  toJudge: number;
  judging: boolean;
  busy: boolean;
  starting: boolean;
  judgeActions?: ReactNode;
  onStartJudge?: () => void;
  openText: (title: string, text: string) => void;
}) {
  const scan = report.scan!;
  return (
    <div className="gr-method">
      {scannedOnly ? (
        <p>
          每组调用一次模型，判断组里哪些是同一个东西、统一叫什么。共{" "}
          {scan.candidate_count} 组
          {judged > 0 ? `，其中 ${judged} 组之前判断过` : ""}，还要判断{" "}
          <strong>{toJudge}</strong> 组，约 <strong>{toJudge} 次</strong>
          模型调用。
        </p>
      ) : (
        <p>
          每组调用一次模型，判断组里哪些是同一个东西、统一叫什么。已判断{" "}
          <strong>
            {judged}/{scan.candidate_count}
          </strong>{" "}
          组{failed ? `，失败 ${failed} 组` : ""}
          {judging ? "，正在判断…" : "。"}
        </p>
      )}
      {scannedOnly && onStartJudge && (
        <div className="gr-actions">
          <button
            type="button"
            className={`primary-button${starting ? " is-loading" : ""}`}
            disabled={busy}
            onClick={onStartJudge}
          >
            开始 AI 判断（约 {toJudge} 次调用）
          </button>
        </div>
      )}
      {report.prompt_tag && (
        <p className="gr-small">
          用的提示词：<code>{report.prompt_tag}</code>{" "}
          {report.system_prompt && (
            <button
              type="button"
              className="link-button button-sm"
              onClick={() =>
                openText("检查漏合并提示词", report.system_prompt!)
              }
            >
              查看
            </button>
          )}
          （在「提示词管理 · 知识图谱」里修改，改完点「重新检查」生效）
        </p>
      )}
      {judgeActions && <div className="gr-actions">{judgeActions}</div>}
    </div>
  );
}
