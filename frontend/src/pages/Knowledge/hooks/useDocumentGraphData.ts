import { useCallback, useEffect, useState } from "react";
import { getDocumentGraph } from "../../../dao/graphBrowse";
import type {
  DocumentGraphData,
  GraphView,
} from "../../../types/api/graphBrowse";
import { retryDocumentGraph, stopDocumentGraph } from "../../../dao/graphBuild";
import type { GraphBuild } from "../../../types/api/graphBuild";
import type { ShowToast } from "../../../types/toast";

function isBuildBusy(build: GraphBuild | null | undefined) {
  return (
    build?.status === "queued" ||
    build?.status === "running" ||
    build?.status === "awaiting_review"
  );
}

export function useDocumentGraphData({
  documentId,
  view,
  page,
  search,
  entityType,
  category,
  focus,
  center,
  limit,
  networkSearch,
  onToast,
}: {
  documentId: string;
  view: GraphView;
  page: number;
  search: string;
  entityType: string | null;
  category: string | null;
  focus: string[];
  center: string | null;
  limit: number;
  networkSearch: string;
  onToast: ShowToast;
}) {
  const [data, setData] = useState<DocumentGraphData | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [stopping, setStopping] = useState(false);
  // null 表示查看生效版本。
  const [versionId, setVersionId] = useState<string | null>(null);
  useEffect(() => setVersionId(null), [documentId]);

  const refresh = useCallback(() => setTick((value) => value + 1), []);
  // 切换页签、翻页、搜索时，新数据回来之前显示占位骨架；建图进度轮询（tick）不算，避免每 3 秒闪一次。
  // 图视图里展开邻居、换中心不显示骨架（画布会整块闪掉），只在切到图时显示一次。
  const requestKey = JSON.stringify(
    view === "network"
      ? [documentId, view, versionId]
      : [documentId, view, page, search, entityType, category, versionId],
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const switching = loadedKey !== requestKey;
  useEffect(() => {
    let cancelled = false;
    getDocumentGraph(documentId, {
      view,
      page,
      q: view === "network" ? networkSearch : search,
      type: entityType,
      category,
      focus,
      center,
      limit,
      version: versionId,
    })
      .then((value) => {
        if (!cancelled) {
          setData(value);
          setLoadedKey(requestKey);
          setError("");
        }
      })
      .catch((reason: Error) => {
        if (cancelled) return;
        // 查看的版本被清理掉了（只保留最近几个）：回到生效版本。
        if (versionId) {
          onToast("error", `${reason.message}，已回到生效版本`);
          setVersionId(null);
          return;
        }
        setLoadedKey(requestKey);
        setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [
    documentId,
    view,
    page,
    search,
    entityType,
    category,
    focus,
    center,
    limit,
    networkSearch,
    versionId,
    tick,
  ]);
  const busy = isBuildBusy(data?.build);
  // 建图进行中每 3 秒刷新一次进度。
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(refresh, 3000);
    return () => window.clearInterval(timer);
  }, [busy, refresh]);

  async function retry() {
    try {
      await retryDocumentGraph(documentId);
      onToast("success", "已开始补跑失败的分片");
      refresh();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  async function stop() {
    if (!data?.build || stopping) return;
    setStopping(true);
    try {
      await stopDocumentGraph(documentId, data.build.id);
      onToast("success", "建图已停止，已保存的抽取结果保留，可以重新建图。");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setStopping(false);
      refresh();
    }
  }

  return {
    data,
    error,
    tick,
    refresh,
    versionId,
    setVersionId,
    switching,
    busy,
    stopping,
    retry,
    stop,
  };
}
