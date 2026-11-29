import { Tag } from "../../../../components/Tag/Tag";
import type { InspectionIssueFull } from "../../../../types/api/inspection";
import { formatTime } from "../../utils/formatTime";

export function ParseQuality({
  detail,
  verifying,
  onVerify,
}: {
  detail: InspectionIssueFull["detail"];
  verifying: boolean;
  onVerify: () => void;
}) {
  const problems = detail.problems ?? [];
  return (
    <div className="inspection-diagnosis">
      <div className="inspection-diagnosis-head">
        <span className="inspection-explain-title">检查结果</span>
        <span className="inspection-diagnosis-time">
          {detail.checked
            ? `${formatTime(detail.checked)} · ${detail.checked_by ? `${detail.checked_by} 手动检查` : "巡检时自动检查"}`
            : ""}
        </span>
        <button
          type="button"
          className="secondary-button button-sm inspection-verify-button"
          disabled={verifying}
          onClick={onVerify}
          title="重新检查这份文档的当前版本"
        >
          {verifying ? "检查中…" : "重新检查"}
        </button>
      </div>
      <p className="inspection-parse-doc">
        《{detail.document_title}》
        {detail.filename && <span>{detail.filename}</span>}
        <span>
          第 {detail.version} 版 · {detail.chunks} 段 · {detail.chars} 字
        </span>
      </p>
      {problems.length === 0 ? (
        <p className="inspection-hint">当前版本没有发现解析问题。</p>
      ) : (
        <ul className="inspection-parse-list">
          {problems.map((problem) => (
            <li key={problem.code}>
              <details>
                <summary>
                  <Tag size="sm" hue={true} className="is-before">
                    {problem.label}
                  </Tag>
                  {problem.message}
                </summary>
                <ul className="inspection-parse-examples">
                  {problem.examples.map((text, index) => (
                    <li key={index}>
                      <code>{text}</code>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
