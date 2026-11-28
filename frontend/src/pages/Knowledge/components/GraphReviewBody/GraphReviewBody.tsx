import type { GraphReviewReport } from "../../../../dao/graphReviews";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { CheckProgress } from "../CheckProgress/CheckProgress";
import { GraphReviewDetails } from "../GraphReviewDetails/GraphReviewDetails";
import { GRAPH_CHECK_ACTIVE_STATUSES } from "../../utils/graphCheckOverview";
import type { ReviewStep } from "../../utils/graphReviewSteps";
import { useGraphReviewBody } from "./useGraphReviewBody";
import { ManualMergeDialog } from "./components/ManualMergeDialog/ManualMergeDialog";
import { ReviewWriteConfirmation } from "./components/ReviewWriteConfirmation/ReviewWriteConfirmation";
import "../../../../styles/graph-review/index.css";

const loadingClass = (on: boolean) => (on ? " is-loading" : "");

// 弹窗正文：读取最新报告；排队、判断、写入时自动刷新。图谱已经写好，这里的合并是可选的。
// 两处入口（实体关系、处理过程）共用。
export function GraphReviewBody({
  documentId,
  buildId,
  tick = 0,
  canRetry = true,
  fallback,
  onChanged,
  initialStep,
}: {
  documentId: string;
  buildId?: string;
  tick?: number;
  canRetry?: boolean;
  fallback?: GraphReviewReport | null;
  onChanged?: () => void;
  // 从别处跳进来时直接停在某一步（例如合并记录里标记撤销后去第 4 步确认）。
  initialStep?: ReviewStep;
}) {
  const {
    data,
    live,
    report,
    toast,
    step,
    setStep,
    choices,
    setChoices,
    picker,
    setPicker,
    pickerGroup,
    action,
    busy,
    canDecide,
    canWrite,
    approved,
    pending,
    groups,
    unresolved,
    changes,
    canRewrite,
    failedCount,
    decide,
    addManual,
    rewrite,
    retry,
    stop,
    resume,
    retryFailed,
  } = useGraphReviewBody({
    documentId,
    buildId,
    tick,
    fallback,
    onChanged,
    initialStep,
  });

  const showRetry =
    canRetry &&
    !!data?.can_confirm &&
    (!live ||
      ["ready", "failed", "idle", "stopped", "scanned"].includes(live.status));

  // 已经有人工决定时，重新检查会把它们清掉，先在按钮旁边确认。
  const retryButton = showRetry && (
    <ConfirmPopover
      when={
        live?.status !== "idle" &&
        !!live?.decisions &&
        Object.keys(live.decisions).length > 0
      }
      message="重新检查会清掉模型判断和你的决定（图谱上已写入的合并保留，直到下次写入）。"
      confirmText="重新检查"
      onConfirm={retry}
    >
      <button
        type="button"
        className={`secondary-button${loadingClass(action === "retry")}`}
        disabled={busy}
      >
        {live?.status === "idle" || !report ? "开始检查" : "重新检查"}
      </button>
    </ConfirmPopover>
  );

  const judgeActions =
    (canDecide && failedCount > 0) || showRetry ? (
      <>
        {canDecide && failedCount > 0 && (
          <button
            type="button"
            className={`secondary-button${loadingClass(action === "retryFailed")}`}
            disabled={busy}
            title="只重新判断失败的组，其他组的判断和你的决定都保留"
            onClick={() => void retryFailed()}
          >
            重试失败的 {failedCount} 组
          </button>
        )}
        {retryButton}
      </>
    ) : null;

  const confirmPanel =
    report?.scan && canDecide && !canWrite ? (
      <p className="graph-note">
        模型还在判断，判断完或停止后才能确认写入；已经判断出的建议可以先在第 3
        步决定。
      </p>
    ) : report?.scan && canWrite ? (
      <ReviewWriteConfirmation
        report={report}
        approved={approved}
        choices={choices}
        busy={busy}
        action={action}
        pending={pending}
        unresolvedCount={unresolved.length}
        changes={changes}
        groupCount={groups.length}
        canRewrite={canRewrite}
        onChoose={(key, choice) =>
          setChoices((items) => ({ ...items, [key]: choice }))
        }
        onView={(anchor) => setPicker({ mode: "group", anchor })}
        onRemove={(ids) =>
          void decide(ids, null).then(
            (ok) => ok && toast("success", "已移除，对应建议回到第 3 步待处理"),
          )
        }
        onNew={() => setPicker({ mode: "new" })}
        onRewrite={rewrite}
      />
    ) : undefined;

  return (
    <div className="gr-body">
      {picker && report?.scan && canWrite && (
        <ManualMergeDialog
          mode={picker.mode}
          report={report}
          documentId={documentId}
          groups={groups}
          pickerGroup={pickerGroup}
          choices={choices}
          addManual={addManual}
          onClose={() => setPicker(null)}
          busy={busy}
          action={action}
        />
      )}
      {live?.stale && !GRAPH_CHECK_ACTIVE_STATUSES.includes(live.status) && (
        <p className="gr-warn">
          前面的检查步骤写入了新结果，合并需要重新检查（点「重新检查」，在最新结果上找候选）。
        </p>
      )}
      {/* 后台检查任务本身失败是状态，不是这次操作的反馈，留在弹窗里说明。 */}
      {live?.status === "failed" && (
        <p className="gr-warn">
          检查漏合并失败：{live.error ?? "未知原因"}
          ，可以点「重新检查」再跑一次。
        </p>
      )}
      {report?.scan && step ? (
        <GraphReviewDetails
          report={report}
          step={step}
          onStep={setStep}
          onDecide={canDecide ? decide : undefined}
          busy={busy}
          loading={action}
          judgeActions={judgeActions}
          confirmPanel={confirmPanel}
          progress={
            live && ["queued", "running", "stopped"].includes(live.status) ? (
              <CheckProgress
                report={live}
                canControl={!!data?.can_confirm}
                busy={busy}
                action={action}
                onStop={() => void stop()}
                onContinue={() => void resume()}
              />
            ) : undefined
          }
          onStartJudge={
            live?.status === "scanned" && data?.can_confirm
              ? () => void resume()
              : undefined
          }
        />
      ) : (
        <>
          <p className="graph-note">
            {report?.status === "idle"
              ? "还没开始检查。图谱已经写好，不检查也能用；点「开始检查」后才会找候选、调用模型。"
              : !data
                ? "正在读取…"
                : report || live
                  ? "正在找可疑项（不调用模型），找完会列出来，确认后再让 AI 判断…"
                  : "这次建图还没有检查漏合并的记录。"}
          </p>
          {retryButton && <div className="gr-actions">{retryButton}</div>}
        </>
      )}
    </div>
  );
}
