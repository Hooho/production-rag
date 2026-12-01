import { type ReactNode } from "react";
import type { ContentMatches } from "../../../../types/api/documentUpload";
import type { UploadGraphOption } from "../../../../types/api/graphChunkTypes";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { UploadGraphField } from "../UploadGraphField/UploadGraphField";

export function UploadModal({
  file,
  title,
  versionNote,
  busy,
  replaceTarget,
  sameTitle,
  mode,
  onModeChange,
  onFileChange,
  onTitleChange,
  onVersionNoteChange,
  onClose,
  onSubmit,
  permission,
  matches,
  onOpenExisting,
  graph,
  onGraphChange,
}: {
  graph: UploadGraphOption | null;
  onGraphChange: (value: UploadGraphOption | null) => void;
  permission: ReactNode;
  file: File | null;
  title: string;
  versionNote: string;
  busy: boolean;
  replaceTarget: DocumentStatus | null;
  sameTitle: DocumentStatus | null;
  mode: "version" | "new" | null;
  onModeChange: (mode: "version" | "new") => void;
  onFileChange: (file: File | null) => void;
  onTitleChange: (title: string) => void;
  onVersionNoteChange: (note: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  matches: ContentMatches | "checking" | null;
  onOpenExisting: (documentId: string) => void;
}) {
  // 按内容判断：自己已经上传过内容完全相同的文档（上传新版本时只看被替换的那份），再传一次服务端也只会打开已有的，直接给「打开」。
  const found = matches && matches !== "checking" ? matches : null;
  const ownSame =
    found?.own.find(
      (item) =>
        !replaceTarget ||
        item.doc_key === (replaceTarget.doc_key ?? replaceTarget.document_id),
    ) ?? null;
  const readable = found && !ownSame ? found.readable : [];
  const asVersion =
    replaceTarget !== null || (sameTitle !== null && mode === "version");
  // 内容和自己已有的完全相同时，不用再选「新版本还是新文档」。
  const needsChoice =
    !ownSame && replaceTarget === null && sameTitle !== null && mode === null;
  return (
    <div
      className="upload-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="upload-modal">
        <div className="upload-modal-heading">
          <div>
            <h2>{replaceTarget ? "上传新版本" : "上传文档"}</h2>
            <p>
              {replaceTarget
                ? `将作为《${replaceTarget.title}》的新版本，处理完成后自动替换当前的 v${replaceTarget.version ?? 1}。`
                : "上传后会进入解析队列，过程逐步展示。"}
            </p>
          </div>
          <button className="upload-modal-close" onClick={onClose}>
            ×
          </button>
        </div>
        <label className="upload-dropzone">
          <input
            type="file"
            accept=".txt,.md,.pdf,.docx,.xlsx,.csv"
            onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
          />
          {file ? (
            <>
              <span className="upload-file-icon">▤</span>
              <strong>{file.name}</strong>
              <small>{Math.ceil(file.size / 1024)} KB · 可解析</small>
            </>
          ) : (
            <>
              <span className="upload-icon">＋</span>
              <strong>选择或拖入文档</strong>
              <small>
                支持 PDF、DOCX、Excel（.xlsx）、CSV、Markdown、TXT · 最大 20 MB
              </small>
            </>
          )}
        </label>
        <label className="upload-title-field">
          文档标题
          <input
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="例如：2025 售后服务政策"
          />
        </label>
        {matches === "checking" && (
          <p className="upload-match is-checking">正在检查内容是否已经存在…</p>
        )}
        {ownSame && (
          <div className="upload-match is-own">
            <strong>你已经上传过内容完全相同的文档</strong>
            <p>
              《{ownSame.title}》v{ownSame.version}
              {ownSame.listing === "unlisted" ? "（已下架）" : ""}
              。内容一样，不需要再上传，直接打开它就行。
            </p>
          </div>
        )}
        {readable.length > 0 && (
          <div className="upload-match is-readable">
            <strong>知识库里已经有内容完全相同的文档，你现在就能检索到</strong>
            <ul>
              {readable.map((item) => (
                <li key={item.document_id}>
                  《{item.title}》 · {item.owner} 上传 ·{" "}
                  {item.visibility === "public"
                    ? "所有人可见"
                    : `共享给${(item.groups ?? []).join("、") || "你所在的部门"}`}
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => onOpenExisting(item.document_id)}
                  >
                    查看
                  </button>
                </li>
              ))}
            </ul>
            <p>
              确定还要上传吗？上传后会保存一份你自己的（直接复制已处理好的结果，不重新计算），之后由你自己管理。
            </p>
          </div>
        )}
        {!ownSame && replaceTarget === null && sameTitle && (
          <div className="same-title-choice">
            <p>
              已存在同名文档《{sameTitle.title}》（当前 v
              {sameTitle.version ?? 1}）。请选择：
            </p>
            <label>
              <input
                type="radio"
                checked={mode === "version"}
                onChange={() => onModeChange("version")}
              />
              作为它的新版本（旧版本不再参与检索）
            </label>
            <label>
              <input
                type="radio"
                checked={mode === "new"}
                onChange={() => onModeChange("new")}
              />
              作为一份新文档（两份同时参与检索）
            </label>
          </div>
        )}
        {!ownSame && !asVersion && !needsChoice && permission}
        {asVersion && (
          <label className="upload-title-field">
            版本说明（可选）
            <input
              value={versionNote}
              onChange={(event) => onVersionNoteChange(event.target.value)}
              placeholder="例如：退货期限改为 15 天"
            />
          </label>
        )}
        {!ownSame && (
          <UploadGraphField
            value={graph}
            onChange={onGraphChange}
            previous={replaceTarget?.document_metadata?.graph ?? null}
            asVersion={asVersion}
          />
        )}
        <div className="upload-modal-actions">
          <button className="secondary-button" onClick={onClose}>
            取消
          </button>
          {ownSame ? (
            <button
              className="primary-button"
              onClick={() => onOpenExisting(ownSame.document_id)}
            >
              打开已有文档 →
            </button>
          ) : (
            <button
              className="primary-button"
              disabled={!file || busy || needsChoice || matches === "checking"}
              onClick={onSubmit}
            >
              {busy
                ? "提交中…"
                : readable.length > 0
                  ? "仍然上传 →"
                  : asVersion
                    ? "上传新版本 →"
                    : "开始解析 →"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
