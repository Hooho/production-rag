import type { ShowToast } from "../../../types/toast";
import { useEffect, useState } from "react";
import {
  getContentMatches,
  fileSha256,
  uploadDocument,
} from "../../../dao/documentUpload";
import type { ContentMatches } from "../../../types/api/documentUpload";
import type { UploadGraphOption } from "../../../types/api/graphChunkTypes";
import type {
  DocumentVisibility,
  DocumentStatus,
} from "../../../types/api/documentTypes";
import { listDocuments } from "../../../dao/documents";
import type { DetailTab } from "../utils/documentStatus";
import { findSameTitle } from "../utils/documentStatus";

export function useKnowledgeUpload({
  documents,
  setDocuments,
  setError,
  onToast,
  onNavigate,
  setDetailTab,
}: {
  documents: DocumentStatus[];
  setDocuments: (documents: DocumentStatus[]) => void;
  setError: (error: string) => void;
  onToast: ShowToast;
  onNavigate: (id: string) => void;
  setDetailTab: (tab: DetailTab) => void;
}) {
  const [title, setTitle] = useState("");
  // 新文档的可见范围，默认只有自己可见；部门列表用于选择共享对象。
  const [visibility, setVisibility] = useState<DocumentVisibility>("private");
  const [shareGroups, setShareGroups] = useState<string[]>([]);
  const [versionNote, setVersionNote] = useState("");
  // 上传时的图检索选项：null 表示不传（新版本沿用上一版的设置）。
  const [uploadGraph, setUploadGraph] = useState<UploadGraphOption | null>(
    null,
  );
  const [file, setFile] = useState<File | null>(null);
  // 选好文件后在浏览器里算 sha256，查自己和自己能看到的文档里有没有内容完全相同的，在上传弹窗里提示。
  const [contentMatches, setContentMatches] = useState<
    ContentMatches | "checking" | null
  >(null);
  useEffect(() => {
    setContentMatches(null);
    if (!file) return;
    let cancelled = false;
    setContentMatches("checking");
    fileSha256(file)
      .then((hash) => (hash ? getContentMatches(hash) : null))
      .then((result) => {
        if (!cancelled) setContentMatches(result);
      })
      .catch(() => {
        if (!cancelled) setContentMatches(null);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);
  // upload 为 null 时不显示弹窗；replaceTarget 为 null 表示从列表上传，由用户决定是新文档还是新版本。
  const [upload, setUpload] = useState<{
    replaceTarget: DocumentStatus | null;
  } | null>(null);
  const [uploadMode, setUploadMode] = useState<"version" | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  // 只在自己上传的文档里找同名文档：别人共享给自己的文档不能上传新版本。
  const sameTitle =
    upload && !upload.replaceTarget
      ? findSameTitle(
          documents.filter((item) => item.can_edit !== false),
          title,
          file,
        )
      : null;

  function openUpload(replaceTarget: DocumentStatus | null) {
    setFile(null);
    setTitle(replaceTarget ? replaceTarget.title : "");
    setVersionNote("");
    setVisibility("private");
    setShareGroups([]);
    setUploadGraph(null);
    setUploadMode(replaceTarget ? "version" : null);
    setError("");
    setUpload({ replaceTarget });
  }

  async function submitUpload() {
    if (!file || busy || !upload) return;
    // 同名文档必须明确选择；不按标题自动替换，避免两份内容不同但同名的文档被悄悄覆盖。
    const target =
      upload.replaceTarget ?? (uploadMode === "version" ? sameTitle : null);
    if (!upload.replaceTarget && sameTitle && uploadMode === null) return;
    setBusy(true);
    setError("");
    try {
      const result = await uploadDocument(
        file,
        title,
        target?.document_id,
        versionNote,
        visibility,
        shareGroups,
        uploadGraph,
      );
      const refreshed = await listDocuments();
      setDocuments(refreshed.documents);
      setUpload(null);
      // 上传结果原先显示在详情页标题下，容易被用户忽略；提交成功后改用全局 Toast，处理进度仍由详情页展示。
      if (result.status === "duplicate") {
        onToast(
          "success",
          "内容与已有版本完全相同，未重新解析，已打开已有文档。",
        );
        setDetailTab("chunks");
      } else {
        // 公开文档的新版本、普通用户申请公开，都要管理员审核后才对所有人生效。
        // 处理完不直接生效：没问题的等上架，有问题的要处理；公开申请要管理员审核。
        const publishNote =
          result.review_pending === "publish"
            ? "已提交公开申请，管理员审核通过前只有你能看到。"
            : "";
        onToast(
          "success",
          target
            ? `已上传为《${target.title}》的第 ${result.version ?? "?"} 版。安全扫描没问题会自动替换当前版本（公开文档要管理员审核），有问题需要你在详情里处理。`
            : `文档已上传，已进入解析队列。安全扫描没问题会自动上架，有问题需要你在详情里处理。${publishNote}`,
        );
        setDetailTab("trace");
      }
      onNavigate(result.document_id);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return {
    file,
    setFile,
    title,
    setTitle,
    versionNote,
    setVersionNote,
    busy,
    upload,
    setUpload,
    sameTitle,
    uploadMode,
    setUploadMode,
    submitUpload,
    openUpload,
    uploadGraph,
    setUploadGraph,
    contentMatches,
    visibility,
    setVisibility,
    shareGroups,
    setShareGroups,
  };
}
