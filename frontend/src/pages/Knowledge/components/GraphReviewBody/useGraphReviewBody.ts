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
} from "../../../../dao/graphReviews";
import type {
  GraphReviewChoice,
  GraphReviewReport,
} from "../../../../types/api/graphReviews";
import { errorText, useToast } from "../../../../components/Toast/Toast";
import {
  decideKey,
  decisionsOf,
  mergeComponents,
  pendingCount,
  planChanges,
  type Decision,
} from "../../utils/graphMergePlan";
import { GRAPH_CHECK_ACTIVE_STATUSES } from "../../utils/graphCheckOverview";
import { defaultStep, type ReviewStep } from "../../utils/graphReviewSteps";

export function useGraphReviewBody({
  documentId,
  buildId,
  tick,
  fallback,
  onChanged,
  initialStep,
}: {
  documentId: string;
  buildId?: string;
  tick: number;
  fallback?: GraphReviewReport | null;
  onChanged?: () => void;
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

  return {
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
  };
}
