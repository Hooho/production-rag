import { Clamp } from "../../../../components/Clamp/Clamp";
import { DocumentStepResult } from "../DocumentStepResult/DocumentStepResult";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { GraphReviewBody } from "../GraphReviewBody/GraphReviewBody";
import { GraphCheckDialogBody } from "../GraphCheckDialogBody/GraphCheckDialogBody";
import { checkOverview, summarizeCheck } from "../../utils/graphCheckOverview";
import { pendingCount } from "../../utils/graphMergePlan";
import type { CheckReport } from "../../../../types/api/graphChecks";
import type { GraphReviewReport } from "../../../../types/api/graphReviews";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { durationTitle, formatDuration } from "../../../../utils/format";
import { useState } from "react";
import type { DocumentStep } from "../../../../types/api/documentTypes";
import { CHECK_STEP_IDS } from "../../utils/documentTrace";
import { CHECK_ROW_IDS } from "../../utils/documentTrace";

export function DocumentTrace({
  documentId,
  onReviewChanged,
  steps,
  onRetry,
  onRetryContexts,
  missingContexts = 0,
  onRetryGraph,
  onRetryReview,
}: {
  documentId: string;
  onReviewChanged?: () => void;
  steps: DocumentStep[];
  onRetry?: () => void;
  onRetryContexts?: () => void;
  missingContexts?: number;
  onRetryGraph?: (buildId?: string) => Promise<void>;
  onRetryReview?: () => Promise<void>;
}) {
  const [retryingGraph, setRetryingGraph] = useState(false);
  const [retryingReview, setRetryingReview] = useState(false);
  const [reviewDetail, setReviewDetail] = useState<GraphReviewReport | null>(
    null,
  );
  // 图谱检查（补抽、关系核对、类型核对、拆分、合并，以及按确认结果重写）在处理流程里只显示一行「图谱检查」，
  // 写明 5 步各自的状态，点按钮打开图谱检查弹窗。
  const [checkOpen, setCheckOpen] = useState(false);
  const checkRows = steps.filter((step) => CHECK_ROW_IDS.has(step.step_id));
  const checkResult = (id: string) => {
    const row = checkRows.find((step) => step.step_id === id);
    return row?.result && "status" in row.result ? row.result : null;
  };
  const overview = checkOverview(
    Object.fromEntries(
      CHECK_STEP_IDS.map(([name, id]) => [
        name,
        summarizeCheck(checkResult(id) as unknown as CheckReport | null),
      ]),
    ),
    checkResult("graph_review") as unknown as GraphReviewReport | null,
  );
  const traceSteps: DocumentStep[] = steps.flatMap((step) =>
    CHECK_ROW_IDS.has(step.step_id)
      ? []
      : step.step_id === "graph_write"
        ? [
            step,
            {
              ...step,
              step_id: "graph_check",
              stage: "graph_check",
              title: "图谱检查",
              status: overview.active
                ? ("running" as const)
                : overview.done
                  ? ("completed" as const)
                  : ("pending" as const),
              detail: overview.text,
              result: null,
              duration_ms: null,
            },
          ]
        : [step],
  );
  if (steps.length === 0)
    return (
      <LoadingSkeleton
        className="document-trace-empty document-trace-skeleton"
        label="正在加载处理阶段"
      >
        <SkeletonBlock className="skeleton-line-short" />
        <SkeletonBlock className="document-trace-skeleton-row" />
        <SkeletonBlock className="document-trace-skeleton-row" />
        <SkeletonBlock className="document-trace-skeleton-row" />
      </LoadingSkeleton>
    );
  return (
    <div className="document-trace">
      {traceSteps.map((step) => {
        // 二次检查在写入图谱之后单独跑，不阻塞建图：有待处理的建议时只给一个入口，不标红也不标黄。
        const review =
          step.step_id === "graph_review" &&
          step.result &&
          "status" in step.result
            ? (step.result as unknown as GraphReviewReport)
            : null;
        const reviewActive =
          !!review &&
          ["queued", "running", "rewriting"].includes(review.status);
        const reviewPending =
          review && !reviewActive && review.scan ? pendingCount(review) : 0;
        if (step.step_id === "graph_check")
          return (
            <div className={`document-step ${step.status}`} key={step.step_id}>
              <span className="document-step-icon">
                {step.status === "completed"
                  ? "✓"
                  : step.status === "running"
                    ? "·"
                    : "○"}
              </span>
              <div className="document-step-copy">
                <strong>{step.title}</strong>
                <small className="document-step-inline">
                  {step.detail}
                  <button
                    type="button"
                    className={`${overview.pending > 0 ? "primary-button" : "secondary-button"} button-sm`}
                    onClick={() => setCheckOpen(true)}
                  >
                    {overview.active
                      ? "查看进度"
                      : overview.pending > 0
                        ? `去处理（${overview.pending} 项待处理）→`
                        : overview.done
                          ? "查看检查结果"
                          : "打开图谱检查"}
                  </button>
                </small>
              </div>
            </div>
          );
        return (
          <div className={`document-step ${step.status}`} key={step.step_id}>
            <span className="document-step-icon">
              {step.status === "completed"
                ? "✓"
                : step.status === "running"
                  ? "·"
                  : step.status === "pending" || step.status === "stopped"
                    ? "○"
                    : "!"}
            </span>
            {/* warning：步骤跑完了但结果有问题（安全扫描发现疑似注入），整行标红。 */}
            <div className="document-step-copy">
              <strong>{step.title}</strong>
              {review ? (
                // 说明和入口放一行：按钮用小号，不抢说明的位置。
                <small className="document-step-inline">
                  {step.detail}
                  <button
                    type="button"
                    className={`${reviewPending > 0 ? "primary-button" : "secondary-button"} button-sm`}
                    onClick={() => setReviewDetail(review)}
                  >
                    {reviewActive
                      ? "查看进度"
                      : reviewPending > 0
                        ? `去处理（${reviewPending} 条待处理）→`
                        : "查看检查过程和结果"}
                  </button>
                </small>
              ) : (
                <Clamp text={step.detail}>
                  <small>{step.detail}</small>
                </Clamp>
              )}
              {!review && step.step_id !== "graph_rewrite" && step.result && (
                <DocumentStepResult result={step.result} />
              )}
            </div>
            {step.duration_ms !== null && step.duration_ms !== undefined && (
              <time title={durationTitle(step.duration_ms)}>
                {formatDuration(step.duration_ms)}
              </time>
            )}
            {step.step_id === "graph_review" &&
              onRetryReview &&
              step.status !== "running" &&
              !reviewActive && (
                <button
                  type="button"
                  className="secondary-button button-sm document-step-retry"
                  disabled={
                    retryingReview ||
                    traceSteps.some(
                      (item) =>
                        item.step_id.startsWith("graph_") &&
                        item.status === "running",
                    )
                  }
                  onClick={async () => {
                    setRetryingReview(true);
                    try {
                      await onRetryReview();
                    } finally {
                      setRetryingReview(false);
                    }
                  }}
                >
                  {retryingReview ? "正在提交…" : "重试"}
                </button>
              )}
            {step.step_id === "graph_extract" &&
              (step.status === "failed" || step.status === "warning") &&
              onRetryGraph && (
                <button
                  type="button"
                  className="secondary-button button-sm document-step-retry"
                  disabled={retryingGraph}
                  onClick={async () => {
                    setRetryingGraph(true);
                    try {
                      // 重试这一步记录的那次建图（每次建图写进步骤结果里的 build_id）。
                      const buildId = step.result?.build_id;
                      await onRetryGraph(
                        typeof buildId === "string" ? buildId : undefined,
                      );
                    } finally {
                      setRetryingGraph(false);
                    }
                  }}
                >
                  {retryingGraph ? "正在重试…" : "重试"}
                </button>
              )}
            {step.step_id !== "graph_extract" &&
              step.status === "failed" &&
              onRetry && (
                <button
                  className="secondary-button button-sm document-step-retry"
                  onClick={onRetry}
                >
                  重试
                </button>
              )}
            {step.step_id === "context" &&
              step.status === "completed" &&
              missingContexts > 0 &&
              onRetryContexts && (
                <button
                  className="secondary-button button-sm document-step-retry"
                  onClick={onRetryContexts}
                >
                  补全 {missingContexts} 个
                </button>
              )}
          </div>
        );
      })}
      {checkOpen && (
        <DetailDialog
          open
          title="图谱检查"
          className="gr-dialog"
          onClose={() => setCheckOpen(false)}
        >
          <GraphCheckDialogBody
            documentId={documentId}
            onChanged={onReviewChanged}
          />
        </DetailDialog>
      )}
      {reviewDetail && (
        <DetailDialog
          open
          title="检查漏合并 · 过程和结果"
          className="gr-dialog"
          onClose={() => setReviewDetail(null)}
        >
          <GraphReviewBody
            documentId={documentId}
            fallback={reviewDetail}
            onChanged={onReviewChanged}
          />
        </DetailDialog>
      )}
    </div>
  );
}
