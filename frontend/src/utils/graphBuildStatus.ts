import type { Tone } from "../types/tags";

export const BUILD_STATUS: Record<string, { label: string; tone: Tone }> = {
  awaiting_review: { label: "等待人工确认", tone: "warning" },
  stopped: { label: "已停止", tone: "neutral" },
  queued: { label: "排队中", tone: "info" },
  running: { label: "建图中", tone: "info" },
  completed: { label: "完成", tone: "success" },
  partial: { label: "部分失败", tone: "warning" },
  failed: { label: "失败", tone: "danger" },
  outdated: { label: "已过期", tone: "warning" },
  none: { label: "未建", tone: "neutral" },
};
export const TRIGGER_LABELS: Record<string, string> = {
  upload: "上传时开启",
  manual: "手动建图",
  batch: "批量建图",
  version: "新版本自动重建",
};
