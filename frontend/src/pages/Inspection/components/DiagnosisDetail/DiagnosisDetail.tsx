import type { InspectionDiagnosis } from "../../../../types/api/inspectionDetails";
import { formatTime } from "../../utils/formatTime";
import { diagnosisSentence } from "../../utils/diagnosisScores";
import { DiagnosisChunks } from "../DiagnosisChunks/DiagnosisChunks";

export function DiagnosisDetail({
  diagnosis,
  verifying,
  onVerify,
}: {
  diagnosis?: InspectionDiagnosis;
  verifying: boolean;
  onVerify: () => void;
}) {
  const button = (
    <button
      type="button"
      className="secondary-button button-sm inspection-verify-button"
      onClick={onVerify}
      disabled={verifying}
      title="按提问人现在的权限，用这些问题重新检索一遍"
    >
      {verifying ? "检索中…" : "重新检索"}
    </button>
  );
  if (!diagnosis) {
    return (
      <div className="inspection-diagnosis">
        <div className="inspection-diagnosis-head">
          <span className="inspection-explain-title">诊断结果</span>
          <span className="inspection-diagnosis-time">
            还没有检索过。巡检时会自动检索，也可以现在手动检索一次。
          </span>
          {button}
        </div>
      </div>
    );
  }
  const limits = diagnosis.thresholds ?? {
    min_score: 0.85,
    near_miss: 0.425,
    out_of_scope: 0.05,
  };
  const who =
    diagnosis.trigger === "manual"
      ? `${diagnosis.checked_by ?? "管理员"} 手动检索`
      : "巡检时系统自动检索";
  return (
    <div className="inspection-diagnosis">
      <div className="inspection-diagnosis-head">
        <span className="inspection-explain-title">诊断结果</span>
        <span className="inspection-diagnosis-time">
          {who}（{formatTime(diagnosis.checked_at)}）：以提问人的权限检索
        </span>
        {button}
      </div>
      <ul>
        {diagnosis.questions.map((item, index) => (
          <li key={index}>
            <div className="inspection-diagnosis-line">
              <span className={`inspection-category is-${item.category}`}>
                {item.label}
              </span>
              <span className="inspection-diagnosis-question">
                {item.question}
              </span>
              <span className="inspection-diagnosis-meta">
                提问人：{item.owner}
              </span>
            </div>
            <p className="inspection-diagnosis-sentence">
              {diagnosisSentence(item, limits)}
            </p>
            {item.documents.length > 0 && (
              <ul className="inspection-diagnosis-docs">
                {item.documents.map((document) => (
                  <li key={document.doc_key}>
                    《{document.title}》 · 上传者 {document.owner} · 当前
                    {document.visibility_label ?? document.visibility}
                    {document.groups.length > 0 &&
                      `（${document.groups.join("、")}）`}
                  </li>
                ))}
              </ul>
            )}
            {!item.routing && (
              <DiagnosisChunks
                chunks={item.chunks}
                owner={item.owner}
                minScore={limits.min_score}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// 重新检索时得分最高的那段资料，默认折叠：得分、是否达到相关门槛、提问人能不能看到，原文显示 3 行可展开。
