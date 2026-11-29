import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { Tag } from "../../../../components/Tag/Tag";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { versionBadge } from "../../utils/documentStatus";
import { formatHistoryDate } from "../../../../utils/formatHistoryDate";

export function DocumentDetailHeading({
  document,
  onBack,
  onSelectVersion,
  onUploadVersion,
  onDelete,
}: {
  document: DocumentStatus;
  onBack: () => void;
  onSelectVersion: (id: string) => void;
  onUploadVersion: () => void;
  onDelete: () => void;
}) {
  const versions = document.versions ?? [];
  const current = versions.find((version) => version.is_current);

  return (
    <div className="document-detail-heading">
      <div>
        <button className="detail-back-button" onClick={onBack}>
          ‹ 返回文档列表
        </button>
        <h2>
          {document.title}
          <Tag
            outline
            mono
            className="is-after"
            tone={document.is_current ? "info" : "danger"}
          >
            {versionBadge(document)}
          </Tag>
        </h2>
        <p>
          {document.filename} · 最后更新{" "}
          {formatHistoryDate(document.updated ?? document.created ?? "", true)}
        </p>
        {!document.is_current && current && (
          <p className="version-hint">
            检索使用的是 v{current.version}，
            <button
              className="link-button"
              onClick={() => onSelectVersion(current.document_id)}
            >
              查看当前版本
            </button>
          </p>
        )}
      </div>
      {document.can_edit !== false && (
        <div className="detail-actions">
          <button className="secondary-button" onClick={onUploadVersion}>
            上传新版本
          </button>
          {/* 删除不再依赖解析状态，卡住或失败的版本也必须能被上传者清理。 */}
          <ConfirmPopover
            danger
            message={`删除“${document.title}”的全部 ${document.versions?.length ?? document.version_count ?? 1} 个版本及其检索索引？未完成的解析也会一并删除。`}
            confirmText="删除"
            onConfirm={onDelete}
          >
            <button className="delete-button detail-delete-button">
              删除文档（全部版本）
            </button>
          </ConfirmPopover>
        </div>
      )}
    </div>
  );
}
