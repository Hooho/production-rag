import type { EvalConfigTemplate } from "../../../types/api/evalTemplates";
import { errorText } from "../../../components/Toast/Toast";
import { useEffect, useState } from "react";
import {
  compareEvalRuns,
  rerunEvalRun,
  deleteEvalRun,
  getEvalRun,
  listEvalRuns,
} from "../../../dao/evalRuns";
import type {
  EvalComparison,
  EvalRun,
  EvalRunBrief,
  EvalSuite,
} from "../../../types/api/evalRuns";
import { rerunEvalBatch } from "../../../dao/evalBatches";
import { getEvalDataset } from "../../../dao/evalDataset";
import type { EvalDataset } from "../../../types/api/evalDataset";
import type { DetailTab } from "../utils/reportTabs";

export function useEvaluation({
  onToast,
  section,
  runId,
  onNavigate,
}: {
  onToast: (kind: "success" | "error", message: string) => void;
  section: string;
  runId?: string;
  onNavigate: (path: string) => void;
}) {
  const [chosenTemplate, setChosenTemplate] =
    useState<EvalConfigTemplate | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [runs, setRuns] = useState<EvalRunBrief[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [suites, setSuites] = useState<EvalSuite[]>([]);
  const selectedId = runId ?? null;
  const [run, setRun] = useState<EvalRun | null>(null);
  const [comparison, setComparison] = useState<EvalComparison | null>(null);
  const [dataset, setDataset] = useState<EvalDataset | null>(null);
  const [runsLoading, setRunsLoading] = useState(true);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [error, setError] = useState("");
  // 刷新评测列表时不再自动打开某条记录，让页面首次进入先展示历史表格。
  async function refreshRuns() {
    const data = await listEvalRuns();
    setRuns(data.runs);
    setRunning(data.running);
    setSuites(data.suites);
    return data;
  }

  useEffect(() => {
    refreshRuns()
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setRunsLoading(false));
    getEvalDataset()
      .then(setDataset)
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setDatasetLoading(false));
  }, []);

  // 地址切换时清掉旧记录和页签，详情只由 URL 中的评测 ID 决定。
  useEffect(() => {
    setError("");
    setRun(null);
    setComparison(null);
    setDetailTab("overview");
  }, [section, selectedId]);

  // 有评测在运行时每两秒刷新进度；运行结束后重新读取当前选中的结果。
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      refreshRuns()
        .then((data) => {
          if (!cancelled && !data.running && selectedId) {
            getEvalRun(selectedId)
              .then((data) => {
                if (!cancelled) setRun(data);
              })
              .catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [running, selectedId]);

  // 选中的评测变化时读取完整结果，并自动和上一次同类评测对比。
  useEffect(() => {
    if (!selectedId) {
      setRun(null);
      return;
    }
    let cancelled = false;
    setRun(null);
    setComparison(null);
    getEvalRun(selectedId)
      .then((data) => {
        if (cancelled) return;
        setRun(data);
        if (data.previous_id && data.status === "completed") {
          compareEvalRuns(data.previous_id, data.id)
            .then((result) => {
              if (!cancelled) setComparison(result);
            })
            .catch(() => {
              if (!cancelled) setComparison(null);
            });
        } else {
          setComparison(null);
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, runs.find((item) => item.id === selectedId)?.status]);

  // 删除后刷新历史列表，并清理可能仍指向该记录的详情状态，避免页面继续显示已删除内容。
  // 历史列表「选项 → 重跑」：照这条记录的配置重新发起，打开新记录看进度。
  async function rerunRun(runId: string) {
    try {
      const started = await rerunEvalRun(runId);
      onNavigate(`/eval/runs/${encodeURIComponent(started.id)}`);
      setDetailTab("overview");
      await refreshRuns();
      onToast("success", "已按这条记录的配置重新开始评测。");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  // 历史列表批次行的「重跑」：照这份报告里每组的配置整批重新跑一份，新报告独立，原报告不动。
  async function rerunBatch(batchId: string) {
    try {
      const started = await rerunEvalBatch(batchId);
      onNavigate(`/eval/batches/${encodeURIComponent(started.id)}`);
      await refreshRuns();
      onToast("success", "已按这份报告的配置重新开始评测。");
    } catch (reason) {
      onToast("error", errorText(reason));
    }
  }

  async function removeRun(runId: string) {
    try {
      await deleteEvalRun(runId);
      if (selectedId === runId) {
        onNavigate("/eval/runs");
        setRun(null);
        setComparison(null);
      }
      await refreshRuns();
      onToast("success", "评测记录已删除。");
    } catch (reason) {
      onToast("error", errorText(reason));
      throw reason;
    }
  }

  const runningRun = runs.find((item) => item.id === running) ?? null;
  const questionCount = run?.questions?.length ?? 0;
  const detailCounts: Record<DetailTab, string | number> = {
    overview: "",
    questions: questionCount || "",
    sweep: run?.sweep?.length ? "" : "",
    variants: run?.variants?.length || "",
  };
  return {
    chosenTemplate,
    setChosenTemplate,
    detailTab,
    setDetailTab,
    runs,
    setRuns,
    running,
    suites,
    selectedId,
    run,
    setRun,
    comparison,
    dataset,
    setDataset,
    runsLoading,
    datasetLoading,
    error,
    refreshRuns,
    rerunRun,
    rerunBatch,
    removeRun,
    runningRun,
    detailCounts,
  };
}
