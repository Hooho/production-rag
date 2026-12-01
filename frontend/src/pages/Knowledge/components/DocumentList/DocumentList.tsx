import { Tag } from "../../../../components/Tag/Tag";
import { documentStatusTone, VISIBILITY_TONES } from "../../../../utils/tags";
import type { Group } from "../../../../types/api/users";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { documentStatusLabel } from "../../utils/documentStatus";
import { pendingVersionHint } from "../../utils/documentStatus";
import { documentChunkCount } from "../../utils/documentStatus";
import { visibilityLabel } from "../../utils/visibility";

export function DocumentList({
  documents,
  username,
  allGroups,
  onSelect,
  onUpload,
}: {
  documents: DocumentStatus[];
  username: string;
  allGroups: Group[];
  onSelect: (documentId: string) => void;
  onUpload: () => void;
}) {
  return (
    <div className="documents-list-card">
      <div className="documents-list-heading">
        <div>
          <h2>文档列表</h2>
          <p>{documents.length} 个文档 · 最近更新</p>
        </div>
        <button
          className="primary-button knowledge-upload-trigger"
          onClick={onUpload}
        >
          ＋ 上传文档
        </button>
      </div>
      {documents.length === 0 ? (
        <div className="empty-docs">还没有导入文档</div>
      ) : (
        <div className="document-list-items">
          {documents.map((document) => (
            <button
              className="document-list-item"
              key={document.document_id}
              onClick={() => onSelect(document.document_id)}
            >
              <span className="document-file-icon">▤</span>
              <span className="document-list-copy">
                <strong>
                  {document.title}
                  <Tag size="sm" outline plain mono className="is-after">
                    v{document.version ?? 1}
                  </Tag>
                  <Tag
                    size="sm"
                    plain
                    className="is-after"
                    tone={
                      VISIBILITY_TONES[document.visibility ?? "private"] ??
                      "neutral"
                    }
                  >
                    {visibilityLabel(
                      document.visibility,
                      document.groups,
                      allGroups,
                    )}
                  </Tag>
                  {document.publish_review && (
                    <Tag
                      size="sm"
                      plain
                      className="is-after"
                      tone={
                        document.publish_review.status === "pending"
                          ? "accent"
                          : "danger"
                      }
                    >
                      {document.publish_review.status === "pending"
                        ? "公开审核中"
                        : "公开未通过"}
                    </Tag>
                  )}
                  {document.listing === "unlisted" && (
                    <Tag size="sm" plain className="is-after" tone="neutral">
                      已下架
                    </Tag>
                  )}
                </strong>
                <small>
                  {document.owner && document.owner !== username
                    ? `${document.owner} 共享 · `
                    : ""}
                  {document.filename}
                  {document.error ? ` · ${document.error}` : ""}
                </small>
                {document.pending && (
                  <small
                    className={`version-pending ${document.pending.status === "failed" || document.pending.status === "rejected" || document.pending.status.startsWith("flagged:") ? "is-failed" : ""}`}
                  >
                    v{document.pending.version}{" "}
                    {documentStatusLabel(document.pending)}
                    {pendingVersionHint(document.pending.status)}
                  </small>
                )}
              </span>
              <span className="document-list-info">
                <Tag dot tone={documentStatusTone(document.status)}>
                  {documentStatusLabel(document)}
                </Tag>
                <small>
                  {documentChunkCount(document) > 0
                    ? `${documentChunkCount(document)} 段`
                    : "等待处理"}
                  {(document.version_count ?? 1) > 1
                    ? ` · 共 ${document.version_count} 个版本`
                    : ""}
                </small>
              </span>
              <span className="document-list-arrow">›</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// 版本历史：列出同一文档的全部版本，点击可查看任一版本的分块和处理流程。
