import { useEffect, useState } from "react";
import {
  approveDocumentReview,
  getDocumentReview,
  rejectDocumentReview,
} from "../../../../../../dao/documentReviews";
import type { DocumentReviewDetail } from "../../../../../../types/api/documentReviews";
import type { ShowToast } from "../../../../../../types/toast";
import { formatShortTime } from "../../../../../../utils/format";
import { ProblemChunks } from "../../../../../../components/Listing/Listing";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import { VISIBILITY_LABELS } from "../../visibilityLabels";
import { ReviewActions } from "../ReviewActions/ReviewActions";
import { ReviewChunks } from "../ReviewChunks/ReviewChunks";

// 一条审核的详情：说明审核什么、注入规则的检查结果、分页的分片正文，以及通过 / 不通过。
export function ReviewDetail({
  reviewId,
  onToast,
  onDecided,
}: {
  reviewId: string;
  onToast: ShowToast;
  onDecided: () => Promise<void>;
}) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DocumentReviewDetail | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getDocumentReview(reviewId, page)
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((reason: Error) => setError(reason.message));
  }, [reviewId, page]);

  const decide = async (action: "approve" | "reject") => {
    if (!data) return;
    setBusy(true);
    try {
      // 带上看到的版本：上传者在这期间又更新了文档，接口会拒绝，需要重新看过。
      if (action === "approve")
        await approveDocumentReview(reviewId, data.document?.document_id);
      else await rejectDocumentReview(reviewId, note.trim());
      onToast(
        "success",
        action === "reject"
          ? "已标记为不通过，上传者会看到原因。"
          : data.review.kind === "publish"
            ? "已通过，文档现在所有人可见。"
            : "已通过，新版本已替换当前版本。",
      );
      await onDecided();
    } catch (reason) {
      onToast("error", (reason as Error).message);
      setData(await getDocumentReview(reviewId, page).catch(() => data));
    } finally {
      setBusy(false);
    }
  };

  if (error)
    return (
      <section className="dr-card">
        <div className="field-error">{error}</div>
      </section>
    );
  if (!data)
    return (
      <section className="dr-card">
        <LoadingSkeleton label="正在加载审核内容">
          <SkeletonBlock className="dr-skeleton" />
        </LoadingSkeleton>
      </section>
    );
  const { review, document, chunks } = data;
  const replaces = data.current_version
    ? `替换当前的第 ${data.current_version} 版`
    : "这是第一版，通过后才对其他人可见";
  const what =
    review.kind === "publish"
      ? `申请把可见范围从「${VISIBILITY_LABELS[data.visibility] ?? data.visibility}」改成所有人`
      : review.kind === "version"
        ? `公开文档的新版本 · ${replaces}`
        : `安全扫描发现疑似注入指令，上传者说明后提交 · ${replaces}`;
  const scan = data.problems?.scan;
  const problemCount = data.problems?.chunks.length ?? 0;
  const decided = `${review.status_label}${review.reviewed_by ? ` · ${review.reviewed_by}` : ""}${review.reviewed ? ` · ${formatShortTime(review.reviewed)}` : ""}${review.note ? ` · ${review.note}` : ""}`;
  return (
    <section className="dr-card dr-detail">
      <header className="dr-detail-head">
        <h2>
          {document?.title ?? "文档"}
          {document && <em>v{document.version}</em>}
        </h2>
        <p>
          {what}
          {document && ` · ${document.owner} 上传 · ${document.filename}`}
          {document?.version_note
            ? ` · 版本说明：${document.version_note}`
            : ""}
        </p>
      </header>
      {review.request_note && (
        <p className="dr-request-note">
          上传者的说明：「{review.request_note}」
        </p>
      )}
      <div className={`dr-injection ${problemCount > 0 ? "is-hit" : ""}`}>
        <p>
          {scan
            ? `安全扫描检查了 ${scan.checked} 个分片：规则命中 ${scan.rule_hits} 处，注入检测模型命中 ${scan.model_hits} 处${scan.model ? `（${scan.model}）` : scan.model_error ? `（模型没参与：${scan.model_error}）` : "（没有注入检测模型）"}。`
            : "这一版没有安全扫描记录（升级前上传的）。"}
          {problemCount > 0
            ? "有问题的分片和命中的原文如下："
            : "规则和模型只认常见写法，没命中不代表安全，请看一遍正文。"}
        </p>
      </div>
      {data.problems && problemCount > 0 && (
        <ProblemChunks chunks={data.problems.chunks} />
      )}
      {chunks && (
        <ReviewChunks
          chunks={chunks}
          problems={data.problems}
          page={page}
          setPage={setPage}
        />
      )}
      {data.can_decide ? (
        <ReviewActions
          note={note}
          onNoteChange={setNote}
          busy={busy}
          isPublish={review.kind === "publish"}
          onDecide={(action) => void decide(action)}
        />
      ) : (
        <p className="dr-blocked">
          {review.status === "pending" ? data.blocked_reason : decided}
        </p>
      )}
    </section>
  );
}
