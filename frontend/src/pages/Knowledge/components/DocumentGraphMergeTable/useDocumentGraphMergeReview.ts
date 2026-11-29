import { useEffect, useState } from "react";
import {
  decideGraphReview,
  getGraphReview,
} from "../../../../dao/graphReviews";
import type { GraphReviewReport } from "../../../../types/api/graphReviews";
import type { GraphMergeRow } from "../../../../types/api/graphBrowse";
import { errorText } from "../../../../components/Toast/Toast";
import type { ShowToast } from "../../../../types/toast";

export function useDocumentGraphMergeReview(
  documentId: string,
  tick: number,
  onToast: ShowToast,
  onChanged: () => void,
) {
  const [review, setReview] = useState<GraphReviewReport | null>(null);
  const [canDecide, setCanDecide] = useState(false);
  // 正在提交撤销 / 取消撤销的那一行：只给它的按钮显示加载图标。
  const [undoing, setUndoing] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    getGraphReview(documentId)
      .then((value) => {
        if (cancelled) return;
        setReview(value.report);
        setCanDecide(value.can_confirm);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [documentId, tick]);
  const reviewDecisions = review?.decisions ?? {};
  const appliedIds = new Set(review?.applied?.approved_ids ?? []);
  const reviewProposals = new Set(
    (review?.judgments ?? []).flatMap((item) =>
      (item.decision?.groups ?? []).map(
        (_, index) => `${item.candidate_id}:${index}`,
      ),
    ),
  );
  const isApproved = (id: string) =>
    reviewDecisions[id]?.decision === "approved";
  // 已写入图谱、但现在不再批准的合并结果：下次写入时会拆开。
  const undoCount = (review?.applied?.groups ?? []).filter((group) =>
    group.proposal_ids.some((id) => !isApproved(id)),
  ).length;
  function undoState(row: GraphMergeRow) {
    const ids = row.review?.proposal_ids ?? [];
    if (!ids.length) return null;
    if (ids.some((id) => appliedIds.has(id) && !isApproved(id)))
      return "marked" as const;
    if (
      review?.status === "ready" &&
      canDecide &&
      ids.every((id) => reviewProposals.has(id))
    )
      return "available" as const;
    return "unavailable" as const;
  }
  async function setUndo(row: GraphMergeRow, undo: boolean) {
    if (!review || undoing) return;
    setUndoing(`${row.review!.proposal_ids.join(",")}:${undo}`);
    try {
      await decideGraphReview(
        documentId,
        review.build_id,
        row.review!.proposal_ids,
        undo ? null : "approved",
      );
      onToast(
        "success",
        undo ? "已标记撤销，到确认页确认后写入图谱才生效" : "已取消撤销",
      );
      onChanged();
    } catch (reason) {
      onToast("error", errorText(reason));
    } finally {
      setUndoing(null);
    }
  }
  return { undoCount, undoState, undoing, setUndo };
}
