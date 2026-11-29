import { Tag } from "../../../../components/Tag/Tag";
import { documentStatusTone } from "../../../../utils/tags";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { documentStatusLabel } from "../../utils/documentStatus";
import { formatHistoryDate } from "../../../../utils/formatHistoryDate";

export function VersionHistory({
  document,
  onSelect,
}: {
  document: DocumentStatus;
  onSelect: (documentId: string) => void;
}) {
  const versions = document.versions ?? [];
  if (versions.length === 0)
    return <div className="document-panel-empty">没有版本记录</div>;
  return (
    <div className="version-history">
      {versions.map((version) => (
        <button
          className={`version-row ${version.document_id === document.document_id ? "is-viewing" : ""}`}
          key={version.document_id}
          onClick={() => onSelect(version.document_id)}
        >
          <strong>v{version.version}</strong>
          <Tag
            dot
            tone={
              version.is_current
                ? "success"
                : documentStatusTone(version.status)
            }
          >
            {version.is_current ? "当前版本" : documentStatusLabel(version)}
          </Tag>
          <span className="version-meta">
            {version.filename}
            {version.created
              ? ` · ${formatHistoryDate(version.created, true)}`
              : ""}
          </span>
          <span className="version-note">
            {version.version_note || "无版本说明"}
          </span>
          {version.error && (
            <span className="version-error" title={version.error}>
              {version.error}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// 格式化上传文件大小。
