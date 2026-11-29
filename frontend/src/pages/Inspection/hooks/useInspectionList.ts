import { useEffect, useState } from "react";
import { listInspectionIssues } from "../../../dao/inspection";
import type {
  InspectionCloseReason,
  InspectionIssueFull,
  InspectionIssuePage,
  InspectionKind,
  InspectionStatus,
} from "../../../types/api/inspection";
import { startInspection } from "../../../dao/inspectionSchedule";
import type { InspectionDiagnosisCategory } from "../../../types/api/inspectionDetails";
import type { ShowToast } from "../../../types/toast";

export function useInspectionList(onToast: ShowToast) {
  const [status, setStatus] = useState<InspectionStatus | null>("open");
  const [kind, setKind] = useState<InspectionKind | null>(null);
  // "无需处理"标签页里按原因筛选；none 是没有注明原因的旧数据。
  const [reason, setReason] = useState<InspectionCloseReason | "none" | null>(
    null,
  );
  // 知识缺口按拒答分类结论筛选（只在类型选了知识缺口时显示）。
  const [diagnosis, setDiagnosis] = useState<
    InspectionDiagnosisCategory | "none" | null
  >(null);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<InspectionIssuePage | null>(null);
  const [loading, setLoading] = useState(true);
  // 展开的问题可以同时有多个，互不影响：对比几个问题时不用来回切换。
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  function toggle(issueId: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  }
  const [starting, setStarting] = useState(false);

  async function reload(quiet = false) {
    if (!quiet) setLoading(true);
    try {
      setData(
        await listInspectionIssues({
          status,
          kind,
          reason: status === "ignored" ? reason : null,
          diagnosis: kind === "knowledge_gap" ? diagnosis : null,
          page,
        }),
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, [status, kind, reason, diagnosis, page]);

  // 巡检在后台执行，运行期间每 3 秒刷新一次，结束后自动显示新结果。
  const running = data?.running ?? false;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => void reload(true), 3000);
    return () => window.clearInterval(timer);
  }, [running, status, kind, reason, page]);

  async function runNow() {
    setStarting(true);
    try {
      await startInspection();
      onToast("success", "已开始巡检，完成后列表会自动刷新");
      await reload(true);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setStarting(false);
    }
  }

  // 问题状态变了之后可能不再属于当前筛选，刷新列表并收起详情。
  function handleChanged(issue: InspectionIssueFull) {
    if (status && issue.status !== status)
      setExpanded((current) => {
        const next = new Set(current);
        next.delete(issue.id);
        return next;
      });
    void reload(true);
  }

  const lastRun = data?.last_run;
  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / data.page_size))
    : 1;
  return {
    status,
    setStatus,
    kind,
    setKind,
    reason,
    setReason,
    diagnosis,
    setDiagnosis,
    page,
    setPage,
    data,
    loading,
    expanded,
    setExpanded,
    toggle,
    starting,
    running,
    runNow,
    handleChanged,
    lastRun,
    totalPages,
  };
}
