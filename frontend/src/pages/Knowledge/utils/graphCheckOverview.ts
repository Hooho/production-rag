import type {
  CheckReport,
  CheckStepName,
  CheckSummary,
} from "../../../types/api/graphChecks";
import type { GraphReviewReport } from "../../../types/api/graphReviews";
import type { CheckStep } from "../components/GraphCheckSteps/GraphCheckSteps";
import { checkProgress, formatClock } from "./graphCheckProgress";
import { pendingCount } from "./graphMergePlan";

export const GRAPH_CHECK_ACTIVE_STATUSES = ["queued", "running", "rewriting"];

export const CHECK_INFO: Record<
  CheckStepName,
  {
    title: string;
    hint: string;
    example: string;
    accept: string;
    reject: string;
  }
> = {
  glean: {
    title: "补抽",
    hint: "补抽漏掉的实体和关系：把【分片原文和已经抽出的】一起交给 AI，让它只补漏掉的。",
    example:
      "原文「段永平 2002 年买入了网易的股票」，建图时只抽出了「段永平」。AI 补抽后补上实体「网易」，和关系「段永平 → 买入 → 网易」。",
    accept: "采纳补抽",
    reject: "不补",
  },
  relation: {
    title: "关系核对",
    hint: "核对关系：原文引用能不能在分片里找到；可疑的交给 AI 看整片原文，判断原文是否支持这条关系。",
    example:
      "关系「段永平 → 投资 → 腾讯」的原文引用是「腾讯的用户黏性很强」：这句话在原文里找得到，但没说段永平投资腾讯。AI 判断「原文不支持」，建议删除。",
    accept: "删除这条关系",
    reject: "保留",
  },
  type: {
    title: "类型核对",
    hint: "核对类型：同一个名字被抽成了不同类型，或者类型不在清单里。",
    example:
      "「腾讯」在 1 片里被抽成「产品」，在另外 5 片里是「组织」。AI 看原文后建议统一成「组织」。",
    accept: "改类型",
    reject: "不改",
  },
  split: {
    title: "拆分",
    hint: "拆开错误的合并：同一个实体下的名字其实指不同的东西（用向量找出），改名拆开。",
    example:
      "「苹果」下面，有几处说的是「段永平长期持有的公司」，有几处说的是「一种水果，用来打比方」。AI 建议把水果那几处拆出去，改名「苹果（水果）」。",
    accept: "按建议拆分",
    reject: "不拆",
  },
};

// 采纳的和上次写入的不一样：还没写入（和后端 checks.unwritten 同一规则）。
// 老的写入记录没记 ids，有写入就当作已经写入了现在的采纳。
export function unwrittenOf(report: {
  items?: { id: string }[];
  decisions?: Record<string, { decision: string } | undefined>;
  applied?: { items: unknown; ids?: string[] } | null;
}) {
  const ids = new Set((report.items ?? []).map((item) => item.id));
  const accepted = Object.entries(report.decisions ?? {})
    .filter(([key, row]) => ids.has(key) && row?.decision === "accept")
    .map(([key]) => key)
    .sort();
  const written =
    report.applied?.ids ??
    (report.applied && countApplied(report.applied.items) > 0 ? accepted : []);
  return accepted.join(",") !== [...written].sort().join(",");
}

export function countApplied(items: unknown) {
  if (Array.isArray(items)) return items.length;
  if (items && typeof items === "object") return Object.keys(items).length;
  return 0;
}

export type CheckSummaries = Partial<Record<CheckStepName, CheckSummary>>;

// 5 步合起来的概况：每步一个状态，加上待处理数、是否进行中。
// 「实体关系」页签的入口按钮、处理流程里的「图谱检查」一行都用它。
export function checkOverview(
  summary: CheckSummaries | null,
  report: GraphReviewReport | null,
  now = Date.now(),
) {
  const pendingMerge =
    report && ["ready", "stopped", "running", "scanned"].includes(report.status)
      ? pendingCount(report)
      : 0;
  const early = CHECK_ORDER.map((step, index) =>
    checkStep(step, index + 1, summary?.[step], now),
  );
  const all = [...early, mergeStep(report, pendingMerge, now)];
  const currentIndex = all.findIndex(
    (item) => !["done", "skipped"].includes(item.state),
  );
  // 当前步骤：第一个还没做完（没写入、没跳过）的步骤；之后还没开始的显示「还没轮到」。
  const steps: CheckStep[] = all.map((item, index) =>
    currentIndex >= 0 &&
    index > currentIndex &&
    item.state === "current" &&
    item.text === "未开始"
      ? { ...item, state: "waiting" }
      : item,
  );
  const pending =
    CHECK_ORDER.reduce(
      (sum, step) => sum + (summary?.[step]?.pending ?? 0),
      0,
    ) + pendingMerge;
  const active =
    CHECK_ORDER.some((step) =>
      ["queued", "running", "rewriting"].includes(
        summary?.[step]?.status ?? "",
      ),
    ) ||
    (!!report && GRAPH_CHECK_ACTIVE_STATUSES.includes(report.status));
  return {
    steps,
    pending,
    active,
    current: currentIndex >= 0 ? currentIndex + 1 : 5,
    done: currentIndex < 0,
    text: steps.map((item) => `${item.title}：${item.text}`).join(" · "),
  };
}

// 和后端 checks.summary 同一规则：从一步的完整报告算出步骤条要的概要（处理流程里拿到的是完整报告）。
export function summarizeCheck(value: CheckReport | null): CheckSummary {
  if (!value) return { status: "idle" };
  const items = value.items ?? [];
  const judgments = value.judgments ?? {};
  const decisions = value.decisions ?? {};
  return {
    status: value.status,
    stale: !!value.stale,
    count: items.length,
    judged: Object.values(judgments).filter((row) => row.status !== "running")
      .length,
    failed: Object.values(judgments).filter((row) => row.status === "failed")
      .length,
    pending: items.filter(
      (item) => judgments[item.id]?.decision?.suggest && !decisions[item.id],
    ).length,
    applied: !!value.applied && countApplied(value.applied.items) > 0,
    accepted: Object.entries(decisions).filter(
      ([key, row]) =>
        row?.decision === "accept" && items.some((item) => item.id === key),
    ).length,
    unwritten: unwrittenOf(value),
    started: value.started ?? null,
    error: value.error ?? null,
  };
}

export const CHECK_ORDER: CheckStepName[] = [
  "glean",
  "relation",
  "type",
  "split",
];

// 前 4 步在步骤条上的状态。
function checkStep(
  step: CheckStepName,
  key: number,
  value: CheckSummary | undefined,
  now: number,
): CheckStep {
  const base = {
    key,
    title: CHECK_INFO[step].title,
    hint: CHECK_INFO[step].hint,
  };
  const status = value?.status ?? "idle";
  const count = value?.count ?? 0;
  const judged = value?.judged ?? 0;
  if (value?.stale && !["idle", "skipped"].includes(status))
    return { ...base, state: "recheck", text: "图已变化，需要重新检查" };
  if (status === "idle") return { ...base, state: "current", text: "未开始" };
  if (status === "skipped")
    return { ...base, state: "skipped", text: "已跳过" };
  if (status === "failed")
    return { ...base, state: "failed", text: "检查失败" };
  if (status === "rewriting")
    return { ...base, state: "current", text: "正在写入图谱" };
  if (status === "queued" || status === "running") {
    const started = value?.started ? Date.parse(value.started) : NaN;
    return {
      ...base,
      state: "current",
      text:
        value?.count === undefined || !count
          ? "找可疑项中"
          : `AI 判断 ${judged}/${count}`,
      elapsed: Number.isNaN(started) ? undefined : formatClock(now - started),
    };
  }
  if (status === "scanned")
    return {
      ...base,
      state: "current",
      text:
        step === "glean"
          ? `选出 ${count} 片，待确认补抽`
          : `找出 ${count} 项，待确认判断`,
    };
  if (status === "stopped")
    return { ...base, state: "current", text: `已停止 ${judged}/${count}` };
  if (value?.failed)
    return { ...base, state: "failed", text: `${value.failed} 项判断失败` };
  if (value?.pending)
    return { ...base, state: "current", text: `待处理 ${value.pending}` };
  // 采纳了但还没确认写入：还是当前步骤，不算完成，不跳到下一步。
  if (value?.unwritten)
    return {
      ...base,
      state: "current",
      text: value.accepted
        ? `采纳 ${value.accepted} 项，待写入`
        : "撤掉上次写入的内容，待写入",
    };
  if (!count)
    return {
      ...base,
      state: "done",
      text: step === "glean" ? "没有要补抽的分片" : "没有发现可疑项",
    };
  return {
    ...base,
    state: "done",
    text: value?.applied ? "已写入" : "已处理完，没有采纳",
  };
}

// 第 ⑤ 步（合并漏掉的）在步骤条上的状态。
function mergeStep(
  report: GraphReviewReport | null,
  pending: number,
  now: number,
): CheckStep {
  const base = {
    key: 5,
    title: "合并",
    hint: "合并漏掉的：向量相似的实体分组，让模型判断是不是同一个，你逐条决定。",
  };
  if (!report || report.status === "idle")
    return { ...base, state: "current", text: "未开始" };
  if (
    report.stale &&
    !["queued", "running", "rewriting"].includes(report.status)
  )
    return { ...base, state: "recheck", text: "图已变化，需要重新检查" };
  if (report.status === "failed")
    return { ...base, state: "failed", text: "检查失败" };
  if (report.status === "rewriting")
    return { ...base, state: "current", text: "正在写入图谱" };
  const value = checkProgress(report, now);
  if (report.status === "queued" || report.status === "running")
    return {
      ...base,
      state: "current",
      text: report.scan
        ? `模型判断 ${value.done}/${value.total}`
        : "找可疑项中",
      elapsed: value.elapsed !== null ? formatClock(value.elapsed) : undefined,
    };
  if (report.status === "scanned")
    return {
      ...base,
      state: "current",
      text: `找出 ${value.total} 组，待确认判断`,
    };
  if (report.status === "stopped")
    return {
      ...base,
      state: "current",
      text: `已停止 ${value.done}/${value.total}`,
    };
  if (value.failed > 0)
    return { ...base, state: "failed", text: `${value.failed} 组判断失败` };
  if (pending > 0)
    return { ...base, state: "current", text: `待处理 ${pending}` };
  return {
    ...base,
    state: "done",
    text: report.applied ? "已写入" : "已处理完，待写入",
  };
}
