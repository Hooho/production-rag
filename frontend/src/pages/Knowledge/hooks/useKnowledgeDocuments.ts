import { useEffect, useState } from "react";
import type { ChunkGraphStatus } from "../../../types/api/graphChunkTypes";
import { listGroups } from "../../../dao/users";
import type { Group } from "../../../types/api/users";
import { getDocument, listDocuments } from "../../../dao/documents";
import { listDocumentChunks } from "../../../dao/documentChunks";
import type {
  ChunkSource,
  DocumentChunkPage,
} from "../../../types/api/documentChunks";
import type { DocumentStatus } from "../../../types/api/documentTypes";
import type { DetailTab } from "../utils/documentStatus";
import { isDocumentBusy } from "../utils/documentStatus";

export function useKnowledgeDocuments(documentId: string | null) {
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [documents, setDocuments] = useState<DocumentStatus[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [detail, setDetail] = useState<DocumentStatus | null>(null);
  const [chunkPage, setChunkPage] = useState(1);
  const [chunkData, setChunkData] = useState<DocumentChunkPage | null>(null);
  // 分块列表按向量来源筛选：全部 / 复用上一版本 / 新计算。
  const [chunkSource, setChunkSource] = useState<ChunkSource | null>(null);
  // 分块列表按图谱的抽取状态筛选：全部 / 新抽取 / 复用 / 失败 / 没抽出实体。
  const [chunkGraphStatus, setChunkGraphStatus] =
    useState<ChunkGraphStatus | null>(null);
  const [chunkLoading, setChunkLoading] = useState(false);
  const [expandedChunks, setExpandedChunks] = useState<Record<string, boolean>>(
    {},
  );
  const [detailTab, setDetailTab] = useState<DetailTab>("chunks");
  const [error, setError] = useState("");
  const selectedId = documentId;
  // 详情单独按版本 id 读取：新上传、尚未生效的版本或已被取代的旧版本不在列表的展示项里。
  const selected = detail && detail.document_id === selectedId ? detail : null;
  const selectedStatus = selected?.status ?? "";
  // 以前逐个轮询列表里的版本 id，新版本处理时列表展示的仍是当前版本，会漏掉进度；
  // 现在只要列表或详情里还有版本在处理，就整体刷新列表和详情。
  const needsPolling =
    documents.some(isDocumentBusy) ||
    (selected !== null && isDocumentBusy(selected));

  useEffect(() => {
    let cancelled = false;
    listDocuments()
      .then((result) => {
        if (!cancelled) setDocuments(result.documents);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      })
      .finally(() => {
        if (!cancelled) setDocumentsLoading(false);
      });
    listGroups()
      .then((result) => {
        if (!cancelled) setAllGroups(result.groups);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setChunkPage(1);
    setChunkSource(null);
    setChunkData(null);
    setExpandedChunks({});
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    getDocument(selectedId)
      .then((result) => {
        if (!cancelled) setDetail(result);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  useEffect(() => {
    if (!needsPolling) return;
    let cancelled = false;

    async function poll() {
      try {
        const result = await listDocuments();
        if (cancelled) return;
        setDocuments(result.documents);
        if (selectedId) {
          const current = await getDocument(selectedId);
          if (!cancelled) setDetail(current);
        }
      } catch (reason) {
        if (!cancelled) setError((reason as Error).message);
      }
    }

    const timer = window.setInterval(() => void poll(), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [needsPolling, selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setChunkData(null);
      return;
    }
    let cancelled = false;
    setChunkLoading(true);
    listDocumentChunks(selectedId, chunkPage, 10, chunkSource, chunkGraphStatus)
      .then((result) => {
        if (!cancelled) setChunkData(result);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      })
      .finally(() => {
        if (!cancelled) setChunkLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, chunkPage, selectedStatus, chunkSource, chunkGraphStatus]);

  return {
    documents,
    setDocuments,
    documentsLoading,
    setDetail,
    setChunkPage,
    chunkData,
    chunkSource,
    setChunkSource,
    chunkGraphStatus,
    setChunkGraphStatus,
    chunkLoading,
    expandedChunks,
    setExpandedChunks,
    detailTab,
    setDetailTab,
    error,
    setError,
    selectedId,
    selected,
    allGroups,
  };
}
