import type { LongMemoryLog } from "../../../types/api/longMemory";

// 提取超过 2 分钟还是「进行中」，多半是服务重启、后台任务丢了，不再等。
const PENDING_TIMEOUT = 120_000;
export function isPending(log: LongMemoryLog) {
  return (
    log.status === "pending" &&
    Date.now() - new Date(log.updated ?? log.created).getTime() <
      PENDING_TIMEOUT
  );
}
