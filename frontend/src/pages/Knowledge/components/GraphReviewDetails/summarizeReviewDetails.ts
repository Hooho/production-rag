import type { GraphReviewReport } from "../../../../types/api/graphReviews";
import { mergeComponents, type Decision } from "../../utils/graphMergePlan";
import type { ReviewStep } from "../../utils/graphReviewSteps";

export function summarizeReviewDetails(
  report: GraphReviewReport,
  allProposals: string[],
  decisions: Readonly<Record<string, Decision>>,
) {
  const scan = report.scan!;
  // 第 3 步只处理模型的建议；人工添加的合并在第 4 步加，不回到第 3 步，但算进第 4 步的合并结果。
  const manualApproved = (report.manual ?? [])
    .map((item) => `${item.id}:0`)
    .filter((id) => decisions[id] === "approved");
  const approvedIds = allProposals.filter((id) => decisions[id] === "approved");
  const rejectedCount = allProposals.filter(
    (id) => decisions[id] === "rejected",
  ).length;
  const pending = allProposals.length - approvedIds.length - rejectedCount;
  const judged = report.judgments.filter(
    (item) => item.status !== "running",
  ).length;
  const failed = report.judgments.filter(
    (item) => item.status === "failed",
  ).length;
  const plan = mergeComponents(
    report,
    [...approvedIds, ...manualApproved].sort(),
  );
  const judging = ["queued", "running"].includes(report.status);
  // 找完可疑项、还没让模型判断（等人确认）。
  const scannedOnly = report.status === "scanned";
  const toJudge = scan.candidate_count - judged;

  const steps: {
    step: ReviewStep;
    label: string;
    by: string;
    value: string;
    state: "done" | "active" | "todo" | "failed";
  }[] = [
    {
      step: 1,
      label: "找出可疑项",
      by: "系统",
      value: `${scan.candidate_count} 组`,
      state: scan.status === "failed" ? "failed" : "done",
    },
    {
      step: 2,
      label: "AI 判断",
      by: "大模型",
      value: scannedOnly
        ? `待开始 · 约 ${toJudge} 次调用`
        : report.status === "stopped"
          ? `已停止 ${judged}/${scan.candidate_count}`
          : `${judged}/${scan.candidate_count}${failed ? ` · 失败 ${failed}` : ""}`,
      state:
        judging || scannedOnly || report.status === "stopped"
          ? "active"
          : failed
            ? "failed"
            : "done",
    },
    {
      step: 3,
      label: "逐条决定",
      by: "人工",
      value: `待处理 ${pending} · 批准 ${approvedIds.length} · 否决 ${rejectedCount}`,
      state:
        allProposals.length === 0 || pending === 0
          ? judging || scannedOnly
            ? "todo"
            : "done"
          : "active",
    },
    {
      step: 4,
      label: "确认",
      by: "人工",
      value: `${plan.length} 个合并结果`,
      state:
        report.status === "rewriting"
          ? "done"
          : plan.length > 0 || report.applied
            ? "active"
            : "todo",
    },
    {
      step: 5,
      label: "写入图谱",
      by: "系统",
      value:
        report.status === "rewriting"
          ? "正在写入"
          : report.applied
            ? `已写入 ${report.applied.groups.length} 个合并`
            : "未写入（可选）",
      state:
        report.status === "rewriting"
          ? "active"
          : report.applied
            ? "done"
            : "todo",
    },
  ];

  return {
    steps,
    planCount: plan.length,
    judging,
    scannedOnly,
    toJudge,
    judged,
    failed,
  };
}
