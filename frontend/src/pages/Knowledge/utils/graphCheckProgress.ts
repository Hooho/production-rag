import type { GraphReviewReport } from "../../../types/api/graphReviews";

export function formatClock(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

// 检查进行到哪了：已判断几组、失败几组、token；用时从开始检查算起，按已判断的平均耗时估算剩余。
export function checkProgress(report: GraphReviewReport, now = Date.now()) {
  const total = report.scan?.candidates.length ?? 0;
  const finished = report.judgments.filter((row) => row.status !== "running");
  const failed = finished.filter((row) => row.status === "failed").length;
  const durations = finished
    .map((row) => row.duration_ms ?? 0)
    .filter((value) => value > 0);
  const average = durations.length
    ? durations.reduce((sum, value) => sum + value, 0) / durations.length
    : 0;
  const started = report.started ? Date.parse(report.started) : NaN;
  return {
    total,
    done: finished.length,
    failed,
    elapsed: Number.isNaN(started) ? null : now - started,
    remaining: average ? average * Math.max(0, total - finished.length) : null,
    tokens: finished.reduce(
      (sum, row) => sum + (row.input_tokens ?? 0) + (row.output_tokens ?? 0),
      0,
    ),
  };
}
