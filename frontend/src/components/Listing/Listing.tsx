import { useState } from "react";
import { Tag } from "../Tag/Tag";
import {
  listDocument,
  submitDocumentReview,
  unlistDocument,
} from "../../dao/documentReviews";
import type { DocumentStatus } from "../../dao/documentTypes";
import { formatShortTime } from "../../utils/format";
import "./Listing.css";
import { FlaggedVersion } from "./components/FlaggedVersion/FlaggedVersion";
export { ProblemChunks } from "./components/ProblemChunks/ProblemChunks";

// 文档上架：上传完不直接生效，处理完停在「待上架」，上传者确认后上架才进入检索；上架后可以下架。
// 安全扫描发现疑似注入指令的版本不能上架：这里列出有问题的分片，在原文上标出命中的地方，
// 上传者可以改好后重新上传，或者写明情况提交管理员审核。
type ShowToast = (kind: "success" | "error", message: string) => void;

const LISTING_LABELS = {
  listed: "已上架",
  unlisted: "已下架",
  never: "还没上架",
};

export function ListingPanel({
  document,
  isAdmin,
  onToast,
  onChanged,
  onUploadVersion,
  onSelectVersion,
}: {
  document: DocumentStatus;
  isAdmin: boolean;
  onToast: ShowToast;
  onChanged: () => Promise<void>;
  onUploadVersion: () => void;
  onSelectVersion: (documentId: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const listing = document.listing ?? "listed";
  const status = document.status;
  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await action();
      await onChanged();
      onToast("success", success);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (document.can_edit === false) return null;
  // 看的是当前版本时，提示还有一个更新的版本在等上架或处理。
  const waiting = document.is_current
    ? (document.versions ?? []).find(
        (version) =>
          !version.is_current &&
          version.version > (document.version ?? 1) &&
          /^(staged|flagged|review):/.test(version.status),
      )
    : undefined;
  const publicNeedsReview = document.visibility === "public" && !isAdmin;
  let body = null;
  if (status.startsWith("staged:")) {
    body = (
      <>
        <p>
          这一版已经处理完，安全扫描没有发现问题。
          {publicNeedsReview
            ? "这是公开文档，点上架后先交给管理员审核，通过后才替换当前版本。"
            : document.is_current
              ? ""
              : "上架后才会被检索到。"}
        </p>
        <div className="lt-actions">
          <button
            type="button"
            className="primary-button"
            disabled={busy}
            onClick={() =>
              void run(
                () => listDocument(document.document_id),
                publicNeedsReview
                  ? "已提交管理员审核，通过后上架。"
                  : "已上架，下一次检索就能用到。",
              )
            }
          >
            {publicNeedsReview ? "上架（提交审核）" : "上架"}
          </button>
        </div>
      </>
    );
  } else if (status.startsWith("flagged:")) {
    body = (
      <FlaggedVersion
        document={document}
        isAdmin={isAdmin}
        busy={busy}
        onList={(note) =>
          void run(
            () => listDocument(document.document_id, note),
            "已上架，备注已记录在文档审核里。",
          )
        }
        onSubmit={(note) =>
          void run(
            () => submitDocumentReview(document.document_id, note),
            "已提交管理员审核，通过后上架。",
          )
        }
        onUploadVersion={onUploadVersion}
      />
    );
  } else if (status.startsWith("review:")) {
    const note = document.version_review?.request_note;
    body = (
      <p>
        这一版正在等管理员审核（
        {formatShortTime(document.version_review?.created)} 提交）
        {note ? `，你的说明：「${note}」` : ""}。通过后自动上架。
      </p>
    );
  } else if (status === "rejected") {
    body = (
      <p>
        这一版没有通过审核：
        {document.version_review?.note ?? document.error ?? "没有填写原因"}
        。请修改后重新上传。
        <button type="button" className="link-text" onClick={onUploadVersion}>
          上传新版本
        </button>
      </p>
    );
  } else if (document.is_current) {
    body = (
      <>
        <p>
          {listing === "listed"
            ? "这一版正在被检索使用。下架后谁都检索不到（包括你自己），版本保留，可以随时重新上架。"
            : "文档已下架，谁都检索不到。重新上架不用再扫描。"}
        </p>
        <div className="lt-actions">
          {listing === "listed" ? (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() =>
                void run(
                  () => unlistDocument(document.document_id),
                  "已下架，检索不到这份文档了。",
                )
              }
            >
              下架
            </button>
          ) : (
            <button
              type="button"
              className="primary-button"
              disabled={busy}
              onClick={() =>
                void run(
                  () => listDocument(document.document_id),
                  "已重新上架。",
                )
              }
            >
              重新上架
            </button>
          )}
        </div>
      </>
    );
  }
  // 看的不是当前版本时，单独标出这一版的状态，和整份文档的上架状态区分开。
  const versionState = document.is_current
    ? ""
    : status.startsWith("staged:")
      ? "待上架"
      : status.startsWith("flagged:")
        ? "扫描有问题"
        : status.startsWith("review:")
          ? "待管理员审核"
          : status === "rejected"
            ? "审核未通过"
            : "";
  const tone =
    status.startsWith("flagged:") || status === "rejected"
      ? "is-danger"
      : status.startsWith("staged:") || status.startsWith("review:")
        ? "is-waiting"
        : listing === "listed"
          ? "is-listed"
          : "is-unlisted";
  return (
    <section className={`lt-panel ${tone}`}>
      <header>
        <strong>上架状态</strong>
        <Tag size="sm" dot tone={listing === "listed" ? "success" : "neutral"}>
          文档{LISTING_LABELS[listing]}
        </Tag>
        {versionState && (
          <Tag size="sm" dot tone={tone === "is-danger" ? "danger" : "warning"}>
            这一版：{versionState}
          </Tag>
        )}
      </header>
      {body}
      {waiting && (
        <p className="lt-waiting">
          v{waiting.version}{" "}
          {waiting.status.startsWith("flagged:")
            ? "安全扫描有问题，需要处理"
            : waiting.status.startsWith("review:")
              ? "正在等管理员审核"
              : "已处理完，等待上架"}
          。
          <button
            type="button"
            className="link-text"
            onClick={() => onSelectVersion(waiting.document_id)}
          >
            去查看
          </button>
        </p>
      )}
    </section>
  );
}
