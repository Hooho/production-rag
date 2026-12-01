import { Tag } from "../../../../components/Tag/Tag";
import { passTone } from "../../../../utils/tags";
import type { InspectionRecheck } from "../../../../types/api/inspectionDetails";
import { formatTime } from "../../utils/formatTime";
import { AnswerText } from "../AnswerText/AnswerText";

export function SystemRecheck({
  recheck,
  verifying,
  onVerify,
}: {
  recheck?: InspectionRecheck;
  verifying: boolean;
  onVerify: () => void;
}) {
  const button = (
    <button
      type="button"
      className="secondary-button button-sm inspection-verify-button"
      onClick={onVerify}
      disabled={verifying}
      title="用最近一条记录的原问题，以原提问人的身份完整重问一遍"
    >
      {verifying ? "提问中…" : "重新提问验证"}
    </button>
  );
  if (!recheck) {
    return (
      <div className="inspection-diagnosis">
        <div className="inspection-diagnosis-head">
          <span className="inspection-explain-title">验证结果</span>
          <span className="inspection-diagnosis-time">
            还没有验证过。巡检时会自动用原问题重新提问，也可以现在手动验证一次。
          </span>
          {button}
        </div>
      </div>
    );
  }
  const who =
    recheck.trigger === "manual"
      ? `${recheck.by ?? "管理员"} 手动验证`
      : "巡检时系统自动验证";
  return (
    <div className="inspection-diagnosis">
      <div className="inspection-diagnosis-head">
        <span className="inspection-explain-title">验证结果</span>
        <span className="inspection-diagnosis-time">
          {who}（{formatTime(recheck.at)}）：以 {recheck.owner} 的身份重新提问
        </span>
        {button}
      </div>
      <div className="inspection-diagnosis-line">
        <Tag dot tone={passTone(recheck.passed)}>
          {recheck.passed ? "已恢复" : "未恢复"}
        </Tag>
        <span className="inspection-diagnosis-question">
          {recheck.question}
        </span>
      </div>
      <p className="inspection-diagnosis-sentence">{recheck.message}。</p>
      {recheck.error && (
        <div className="inspection-event-line">
          <code>{recheck.error}</code>
        </div>
      )}
      {recheck.answer && (
        <AnswerText label="这次的回答：" text={recheck.answer} />
      )}
    </div>
  );
}
