import type { TraceStep } from "../../../types/api/chat";

// 整个请求的总耗时：取各阶段中最大的累计时间。每个阶段右侧现在显示的是这一步自己的耗时，总耗时单独放在标题里。
export function totalElapsed(steps: TraceStep[]) {
  let total: number | null = null;
  for (const step of steps) {
    if (
      step.elapsed_ms !== undefined &&
      (total === null || step.elapsed_ms > total)
    )
      total = step.elapsed_ms;
  }
  return total;
}
