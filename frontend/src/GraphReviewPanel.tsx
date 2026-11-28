import { useEffect, useRef, useState } from "react";
import {
  addGraphReviewManual,
  continueGraphReview,
  decideGraphReview,
  getGraphReview,
  stopGraphReview,
  retryFailedGraphReview,
  retryGraphReview,
  rewriteGraphReview,
  type GraphReviewChoice,
  type GraphReviewReport,
} from "./dao/graphReviews";
import { DetailDialog } from "./components/DetailDialog/DetailDialog";
import { ConfirmPopover } from "./components/ConfirmPopover/ConfirmPopover";
import { errorText, useToast } from "./components/Toast/Toast";
import { CheckProgress } from "./pages/Knowledge/components/CheckProgress/CheckProgress";
import {
  decideKey,
  decisionsOf,
  mergeComponents,
  pendingCount,
  planChanges,
  type Decision,
} from "./pages/Knowledge/utils/graphMergePlan";
import { MergePlan } from "./pages/Knowledge/components/MergePlan/MergePlan";
import { JoinEntities } from "./pages/Knowledge/components/JoinEntities/JoinEntities";
import { NewMerge } from "./pages/Knowledge/components/NewMerge/NewMerge";
import { GRAPH_CHECK_ACTIVE_STATUSES } from "./pages/Knowledge/utils/graphCheckOverview";
import {
  defaultStep,
  type ReviewStep,
} from "./pages/Knowledge/utils/graphReviewSteps";
import { GraphReviewDetails } from "./pages/Knowledge/components/GraphReviewDetails/GraphReviewDetails";
import "./styles/graph-review/index.css";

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
  const [data, setData] = useState<Awaited<
    ReturnType<typeof getGraphReview>
  > | null>(null);
  const [choices, setChoices] = useState<Record<string, GraphReviewChoice>>({});
  // 操作反馈统一走 Toast（AGENTS.md「前端交互约束 · 操作反馈」），弹窗里不再放错误横幅。
  const toast = useToast();
  const loadFailed = useRef(false);
  // 正在执行的操作（null 表示空闲）：按钮据此显示加载图标。
  const [action, setAction] = useState<string | null>(null);
  const busy = action !== null;
  const [poll, setPoll] = useState(0);
  const [step, setStep] = useState<ReviewStep | null>(null);
  // 人工合并浮窗：看某个结果（按结果里的一个实体找）或新建。
  const [picker, setPicker] = useState<
    { mode: "group"; anchor: string } | { mode: "new" } | null
  >(null);
  useEffect(() => {
    let cancelled = false;
    getGraphReview(documentId)
      .then((value) => {
        if (!cancelled) {
          setData(value);
          loadFailed.current = false;
        }
      })
      .catch((reason) => {
        // 轮询时连续失败只提示一次。
        if (cancelled || loadFailed.current) return;
        loadFailed.current = true;
        toast("error", `读取检查漏合并失败：${errorText(reason)}`);
      });
    return () => {
      cancelled = true;
    };
  }, [documentId, buildId, tick, poll]);
  const live =
    data?.report && (!buildId || data.report.build_id === buildId)
      ? data.report
      : null;
  // 处理过程里看的是旧建图记录时，最新报告对不上，就展示步骤里存的快照（只读）。
  const report =
    live ??
    (fallback && (!data?.report || data.report.build_id !== fallback.build_id)
      ? fallback
      : null);
  const active = !!live && GRAPH_CHECK_ACTIVE_STATUSES.includes(live.status);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setPoll((value) => value + 1), 3000);
    return () => window.clearTimeout(timer);
  }, [active, poll]);
  const wasActive = useRef(false);
  useEffect(() => {
    // 判断或写入刚结束：通知外面刷新（处理过程、实体关系页签）。
    if (wasActive.current && !active) onChanged?.();
    wasActive.current = active;
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  // 第一次拿到报告时决定停在哪一步，之后由用户切换。
  useEffect(() => {
    if (report?.scan && step === null)
      setStep(initialStep ?? defaultStep(report));
  }, [report, step]);
  // 判断进行中、停止后也能先决定已经判断完的；写入（和人工合并）要等判断完或停止。
  const canDecide =
    !!live &&
    ["ready", "stopped", "scanned", "running", "queued"].includes(
      live.status,
    ) &&
    !!data?.can_confirm;
  const canWrite =
    !!live &&
    ["ready", "stopped", "scanned"].includes(live.status) &&
    !!data?.can_confirm;
  const decisions = report ? decisionsOf(report) : {};
  const approved = Object.keys(decisions)
    .filter((id) => decisions[id] === "approved")
    .sort();
  const pending = report ? pendingCount(report) : 0;
  const groups = report?.scan ? mergeComponents(report, approved) : [];
  const unresolved = groups.filter(
    (group) => group.options.length > 1 && !choices[group.key],
  );
  const changes = report?.scan
    ? planChanges(report, approved, choices).changes
    : 0;
  // 和上次写入相比有变化才需要写入；第一次写入时每条都算新增。
  const canRewrite = canWrite && changes > 0;
  const failedCount = (live?.judgments ?? []).filter(
    (item) => item.status === "failed",
  ).length;

  // 返回是否成功：失败已经用 Toast 提示过，调用方只在成功时接着做事。
  async function run(name: string, task: () => Promise<unknown>) {
    if (busy) return false;
    setAction(name);
    try {
      await task();
      return true;
    } catch (reason) {
      toast("error", errorText(reason));
      return false;
    } finally {
      setAction(null);
    }
  }

  async function decide(
    ids: string[],
    decision: "approved" | "rejected" | null | undefined,
  ) {
    if (!live) return false;
    return run(decideKey(ids, decision), async () => {
      const next = await decideGraphReview(
        documentId,
        live.build_id,
        ids,
        decision ?? null,
      );
      setData((value) => (value ? { ...value, report: next } : value));
    });
  }

  async function addManual(
    ids: string[],
    choice: GraphReviewChoice,
    key: string,
  ) {
    if (!live) return false;
    return run(key, async () => {
      const next = await addGraphReviewManual(
        documentId,
        live.build_id,
        ids,
        choice.name,
        choice.type,
      );
      setData((value) => (value ? { ...value, report: next } : value));
    });
  }
  const pickerGroup =
    picker?.mode === "group"
      ? (groups.find((group) => group.entityIds.includes(picker.anchor)) ??
        null)
      : null;

  async function rewrite() {
    if (!live) return;
    await run("rewrite", async () => {
      const resolutions = Object.fromEntries(
        groups
          .filter((group) => group.options.length > 1)
          .map((group) => [group.key, choices[group.key]]),
      );
      await rewriteGraphReview(documentId, live.build_id, resolutions);
      toast(
        "success",
        `已提交：按 ${groups.length} 个合并结果写入，完成后存为新版本（不自动生效，在「图谱版本」里设为生效）`,
      );
      setData(await getGraphReview(documentId));
      setStep(5);
      onChanged?.();
    });
  }

  async function retry() {
    await run("retry", async () => {
      await retryGraphReview(documentId);
      toast("success", "已开始找可疑项，找完会先告诉你要调用模型几次");
      setData(await getGraphReview(documentId));
      setStep(1);
      onChanged?.();
    });
  }

  async function stop() {
    await run("stop", async () => {
      await stopGraphReview(documentId);
      toast("success", "已停止：判断完的保留，可以继续检查");
      setData(await getGraphReview(documentId));
    });
  }

  async function resume() {
    await run("continue", async () => {
      await continueGraphReview(documentId);
      toast("success", "已开始让模型判断：只判断还没判断的组");
      setData(await getGraphReview(documentId));
    });
  }

  async function retryFailed() {
    await run("retryFailed", async () => {
      await retryFailedGraphReview(documentId);
      toast("success", `已排队重试 ${failedCount} 组`);
      setData(await getGraphReview(documentId));
      onChanged?.();
    });
  }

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
      <div className="gr-confirm">
        <p className="gr-small">
          下面是这次写入会改变的合并：根据第 3
          步批准的建议整理，相关的几条会接成一个结果，并标出和上次写入相比的变化（新增、扩大、缩小、接成、拆出、改名等）；
          整条都不再批准的列为「撤掉」，写入后拆开。已写入且没有变化的收在下面，不用再确认。还有{" "}
          {pending} 条没处理，保持分开。
        </p>
        <MergePlan
          report={report}
          approved={approved}
          choices={choices}
          onChoose={(key, choice) =>
            setChoices((items) => ({ ...items, [key]: choice }))
          }
          busy={busy}
          loading={action}
          onView={(anchor) => setPicker({ mode: "group", anchor })}
          onRemove={(ids) =>
            void decide(ids, null).then(
              (ok) =>
                ok && toast("success", "已移除，对应建议回到第 3 步待处理"),
            )
          }
        />
        <div className="gr-actions">
          <button
            type="button"
            className="secondary-button gr-actions-start"
            disabled={busy}
            title="模型没找出来的，自己搜实体合并"
            onClick={() => setPicker({ mode: "new" })}
          >
            + 新建人工合并
          </button>
          {unresolved.length > 0 && (
            <span className="gr-warn-inline">
              有 {unresolved.length} 个合并结果要先选名字
            </span>
          )}
          <ConfirmPopover
            message={`写入 ${changes} 处变化？写入后图谱上共 ${groups.length} 个合并，从已保存的抽取结果重新写一遍，不调用模型。写入结果存为一个新版本，不会马上生效，要在「图谱版本」里设为生效。${pending > 0 ? `还有 ${pending} 条未处理，保持分开。` : ""}`}
            confirmText="写入图谱"
            onConfirm={rewrite}
          >
            <button
              type="button"
              className={`primary-button${loadingClass(action === "rewrite")}`}
              disabled={busy || unresolved.length > 0 || !canRewrite}
              title={canRewrite ? undefined : "和上次写入相比没有新改动"}
            >
              {`确认，写入图谱（${changes} 处变化）`}
            </button>
          </ConfirmPopover>
        </div>
      </div>
    ) : undefined;

  return (
    <div className="gr-body">
      {picker && report?.scan && canWrite && (
        <DetailDialog
          open
          title={picker.mode === "group" ? "加入新实体" : "新建人工合并"}
          className="gr-picker-dialog"
          onClose={() => setPicker(null)}
        >
          {picker.mode === "new" ? (
            <NewMerge
              report={report}
              documentId={documentId}
              groups={groups}
              onAdd={addManual}
              onClose={() => setPicker(null)}
              busy={busy}
              loading={action}
            />
          ) : pickerGroup ? (
            <JoinEntities
              report={report}
              documentId={documentId}
              group={pickerGroup}
              target={choices[pickerGroup.key] ?? pickerGroup.options[0]}
              groups={groups}
              onAdd={addManual}
              onClose={() => setPicker(null)}
              busy={busy}
              loading={action}
            />
          ) : (
            <p className="graph-note">这个合并结果已经移除。</p>
          )}
        </DetailDialog>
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
