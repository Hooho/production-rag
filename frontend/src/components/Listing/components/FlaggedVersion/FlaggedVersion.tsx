import { useEffect, useState } from "react";
import { getDocumentProblems } from "../../../../dao/documentReviews";
import type { DocumentProblems } from "../../../../types/api/documentReviews";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { ProblemChunks } from "../ProblemChunks/ProblemChunks";

// 扫描有问题的版本：说明为什么不能上架、列出有问题的分片，以及两种处理方式。
export function FlaggedVersion({
  document,
  isAdmin,
  busy,
  onList,
  onSubmit,
  onUploadVersion,
}: {
  document: DocumentStatus;
  isAdmin: boolean;
  busy: boolean;
  onList: (note: string) => void;
  onSubmit: (note: string) => void;
  onUploadVersion: () => void;
}) {
  const [data, setData] = useState<DocumentProblems | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [adminNote, setAdminNote] = useState("");
  useEffect(() => {
    getDocumentProblems(document.document_id)
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, [document.document_id]);
  const scan = data?.scan ?? document.document_metadata?.injection_scan;
  return (
    <>
      <p className="lt-alert">
        安全扫描发现疑似注入指令，这一版不能上架
        {scan
          ? `（规则命中 ${scan.rule_hits} 处，注入检测模型命中 ${scan.model_hits} 处）`
          : ""}
        。文档里藏的指令会被当成资料交给模型，可能让回答被带偏。请检查下面标出的原文：
      </p>
      {error && <div className="field-error">{error}</div>}
      {data && <ProblemChunks chunks={data.chunks} />}
      <div className="lt-resolve">
        <div className="lt-option">
          <strong>改好后重新上传</strong>
          <small>删掉或改写标出的内容，作为新版本上传，会重新扫描。</small>
          <button
            type="button"
            className="secondary-button"
            onClick={onUploadVersion}
          >
            上传新版本
          </button>
        </div>
        {/* 管理员自己就是审核人，不显示「提交审核」，用下面的「直接上架」。 */}
        {!isAdmin && (
          <div className="lt-option">
            <strong>内容没有问题，提交管理员审核</strong>
            <small>
              例如这是一篇讲提示注入的文章，命中的内容是在举例。写明情况，管理员看过后决定是否上架。
            </small>
            <textarea
              value={note}
              rows={2}
              maxLength={300}
              placeholder="说明为什么这些内容没有问题"
              onChange={(event) => setNote(event.target.value)}
            />
            <button
              type="button"
              className="primary-button"
              disabled={busy || !note.trim()}
              onClick={() => onSubmit(note.trim())}
            >
              提交审核
            </button>
          </div>
        )}
        {isAdmin && (
          <div className="lt-option">
            <strong>内容没有问题，直接上架</strong>
            <small>
              你是管理员，看过内容确认没问题可以直接上架。备注会记成一条审核记录，之后在「文档审核
              › 已处理」里能查到。
            </small>
            <textarea
              value={adminNote}
              rows={2}
              maxLength={300}
              placeholder="必填：说明为什么这些内容没有问题"
              onChange={(event) => setAdminNote(event.target.value)}
            />
            <button
              type="button"
              className="primary-button"
              disabled={busy || !adminNote.trim()}
              onClick={() => onList(adminNote.trim())}
            >
              直接上架
            </button>
          </div>
        )}
      </div>
    </>
  );
}
