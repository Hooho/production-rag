import type { GraphReviewReport } from "../../../types/api/graphReviews";
import { pendingCount } from "./graphMergePlan";

// 五步，每步一个页签，只显示这一步的内容。
export type ReviewStep = 1 | 2 | 3 | 4 | 5;

// 打开时停在哪一步：判断中 → 2；还有待处理 → 3；有批准、还没写入 → 4；写入中或都处理完 → 5。
export function defaultStep(report: GraphReviewReport): ReviewStep {
  if (!report.scan || report.status === "scanned") return 1;
  if (["queued", "running"].includes(report.status)) return 2;
  if (report.status === "rewriting") return 5;
  if (pendingCount(report) > 0) return 3;
  const approved = Object.values(report.decisions ?? {}).filter(
    (item) => item.decision === "approved",
  ).length;
  if (approved > 0 || report.applied) return report.applied ? 5 : 4;
  return 2;
}
