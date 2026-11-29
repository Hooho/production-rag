import { useEffect, useState } from "react";
import {
  backfillGraphVectors,
  getGraphTasks,
  getGraphVectors,
  queueGraphVersionVectors,
} from "../../../dao/graphTasks";
import type {
  GraphTask,
  GraphVectorStatus,
} from "../../../types/api/graphTasks";
import { vectorsBusy } from "../components/GraphVectorProgress/GraphVectorProgress";
import { errorText } from "../../../components/Toast/Toast";

export function useGraphTasks(
  onToast: (kind: "success" | "error", message: string) => void,
) {
  const [items, setItems] = useState<GraphTask[] | null>(null);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<{ ids: string[]; title: string } | null>(
    null,
  );
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getGraphTasks()
      .then((value) => !cancelled && setItems(value.items))
      .catch((reason: Error) => !cancelled && setError(reason.message));
    return () => {
      cancelled = true;
    };
  }, [tick]);
  // 图检索向量：生效版本里多少已经算好、多少还缺；还缺时可以补算（排进建图队列）。
  const [vectors, setVectors] = useState<GraphVectorStatus | null>(null);
  const [backfilling, setBackfilling] = useState(false);
  // 打开了哪一行的向量进度抽屉（按 doc_key 记，轮询刷新后抽屉里的进度跟着变）。
  const [vectorKey, setVectorKey] = useState<string | null>(null);
  // 正在请求单独算向量的那一行（按 doc_key），按钮显示加载状态。
  const [queueing, setQueueing] = useState<string | null>(null);
  async function queueVectors(task: GraphTask) {
    if (!task.vectors) return;
    setQueueing(task.doc_key);
    try {
      const result = await queueGraphVersionVectors(task.vectors.version_id);
      setVectors(result);
      setTick((value) => value + 1);
      onToast("success", `已排队计算《${task.title}》的图检索向量`);
    } catch (reason) {
      onToast("error", errorText(reason));
    } finally {
      setQueueing(null);
    }
  }
  useEffect(() => {
    let cancelled = false;
    getGraphVectors()
      .then((value) => !cancelled && setVectors(value))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [tick]);
  async function backfill() {
    setBackfilling(true);
    try {
      const result = await backfillGraphVectors();
      setVectors(result);
      // 立刻刷新列表：补算的那几行马上显示「排队中」，之后自动轮询进度。
      setTick((value) => value + 1);
      onToast(
        "success",
        result.queued > 0
          ? `已排队补算 ${result.queued} 个图谱版本的向量`
          : "没有缺向量的图谱版本",
      );
    } catch (reason) {
      onToast("error", errorText(reason));
    } finally {
      setBackfilling(false);
    }
  }
  const busy = items?.some(
    (item) =>
      item.state === "queued" ||
      item.state === "running" ||
      vectorsBusy(item.vectors),
  );
  const vectorItem = vectorKey
    ? items?.find((item) => item.doc_key === vectorKey)
    : null;
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 3000);
    return () => window.clearInterval(timer);
  }, [busy]);
  return {
    items,
    error,
    checked,
    setChecked,
    dialog,
    setDialog,
    setTick,
    vectors,
    backfilling,
    setVectorKey,
    queueing,
    queueVectors,
    backfill,
    vectorItem,
  };
}
