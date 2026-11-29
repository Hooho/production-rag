import { KnowledgeUpload } from "./components/KnowledgeUpload/KnowledgeUpload";
import type { ShowToast } from "../../types/toast";
import { DocumentGraph } from "./components/DocumentGraph/DocumentGraph";
import { ListingPanel } from "../../components/Listing/Listing";
import {
  deleteDocument,
  retryDocument,
  retryDocumentContexts,
  getDocument,
  listDocuments,
} from "../../dao/documents";
import { retryDocumentGraph } from "../../dao/graphBuild";
import { retryGraphReview } from "../../dao/graphReviews";
import type { AuthUser } from "../../types/api/auth";
import type { DocumentStatus } from "../../types/api/documentTypes";
import { DocumentListSkeleton } from "./components/DocumentListSkeleton/DocumentListSkeleton";
import { DocumentDetailSkeleton } from "./components/DocumentDetailSkeleton/DocumentDetailSkeleton";
import { DocumentList } from "./components/DocumentList/DocumentList";
import { DocumentDetail } from "./components/DocumentDetail/DocumentDetail";
import { PermissionPanel } from "./components/PermissionPanel/PermissionPanel";
import { useKnowledgeDocuments } from "./hooks/useKnowledgeDocuments";
import { useKnowledgeUpload } from "./hooks/useKnowledgeUpload";

export default function Knowledge({
  user,
  documentId,
  onToast,
  onNavigate,
}: {
  user: AuthUser;
  documentId: string | null;
  onToast: ShowToast;
  onNavigate: (documentId: string | null) => void;
}) {
  const {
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
  } = useKnowledgeDocuments(documentId);
  const uploadForm = useKnowledgeUpload({
    documents,
    setDocuments,
    setError,
    onToast,
    onNavigate,
    setDetailTab,
  });
  function selectDocument(documentId: string) {
    setDetailTab("chunks");
    setError("");
    onNavigate(documentId);
  }

  function backToList() {
    setError("");
    onNavigate(null);
  }

  async function remove(document: DocumentStatus) {
    // 原来处理中直接禁止删除，导致失败或卡住的文档无法清理；后端现在会连同未完成版本和已生成数据一起删除。
    setError("");
    try {
      await deleteDocument(document.document_id);
      const refreshed = await listDocuments();
      setDocuments(refreshed.documents);
      backToList();
      onToast("success", `已删除《${document.title}》及其全部版本。`);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  // 失败的版本重新进入解析队列。以前失败后只能重新上传文件或手动改数据库再重启 worker。
  async function retry(document: DocumentStatus) {
    try {
      await retryDocument(document.document_id);
      setDetail(await getDocument(document.document_id));
      setDocuments((await listDocuments()).documents);
      onToast("success", `《${document.title}》已重新进入解析队列。`);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  // 只为上下文生成失败的分片补生成说明；文档继续提供检索，完成后"生成分片上下文"这一步会更新数量。
  async function retryContexts(document: DocumentStatus) {
    try {
      await retryDocumentContexts(document.document_id);
      setDetail(await getDocument(document.document_id));
      onToast(
        "success",
        "已开始补全缺少的上下文说明，完成后刷新分块即可看到。",
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  return (
    <section
      className={`knowledge-layout ${selectedId ? "knowledge-detail-layout" : "knowledge-list-layout"}`}
    >
      {selectedId ? (
        selected ? (
          <DocumentDetail
            document={selected}
            tab={detailTab}
            chunkData={chunkData}
            chunkLoading={chunkLoading}
            expandedChunks={expandedChunks}
            onTabChange={setDetailTab}
            onPageChange={(page) => {
              setChunkPage(page);
              setExpandedChunks({});
            }}
            chunkSource={chunkSource}
            onSourceChange={(source) => {
              setChunkSource(source);
              setChunkPage(1);
              setExpandedChunks({});
            }}
            chunkGraphStatus={chunkGraphStatus}
            onGraphStatusChange={(status) => {
              setChunkGraphStatus(status);
              setChunkPage(1);
              setExpandedChunks({});
            }}
            onRetryChunkGraph={(chunkId) => {
              retryDocumentGraph(
                selected.document_id,
                chunkData?.graph?.build_id,
                chunkId,
              )
                .then(() =>
                  onToast(
                    "success",
                    "已开始重试这一片，完成后在「实体关系」页签或刷新分块即可看到。",
                  ),
                )
                .catch((reason: Error) => onToast("error", reason.message));
            }}
            graphPanel={<DocumentGraph document={selected} onToast={onToast} />}
            onToggleChunk={(chunkId) =>
              setExpandedChunks((items) => ({
                ...items,
                [chunkId]: !items[chunkId],
              }))
            }
            onBack={backToList}
            onDelete={() => void remove(selected)}
            onRetry={() => void retry(selected)}
            onRetryContexts={() => void retryContexts(selected)}
            onReviewChanged={() =>
              void getDocument(selected.document_id)
                .then(setDetail)
                .catch(() => undefined)
            }
            onRetryReview={async () => {
              try {
                await retryGraphReview(selected.document_id);
                setDetail(await getDocument(selected.document_id));
                onToast(
                  "success",
                  "检查漏合并已重新排队，将复用已有抽取结果。",
                );
              } catch (reason) {
                onToast("error", (reason as Error).message);
              }
            }}
            onRetryGraph={async (buildId) => {
              try {
                await retryDocumentGraph(selected.document_id, buildId);
                setDetail(await getDocument(selected.document_id));
                onToast(
                  "success",
                  "已开始重试：只补跑失败的分片，再重新合并、写入图谱。",
                );
              } catch (reason) {
                onToast("error", (reason as Error).message);
              }
            }}
            onUploadVersion={() => uploadForm.openUpload(selected)}
            onSelectVersion={selectDocument}
            permission={
              <>
                <ListingPanel
                  document={selected}
                  isAdmin={user.is_admin}
                  onToast={onToast}
                  onUploadVersion={() => uploadForm.openUpload(selected)}
                  onSelectVersion={selectDocument}
                  onChanged={async () => {
                    setDetail(await getDocument(selected.document_id));
                    setDocuments((await listDocuments()).documents);
                  }}
                />
                <PermissionPanel
                  document={selected}
                  allGroups={allGroups}
                  isAdmin={user.is_admin}
                  onToast={onToast}
                  onSaved={async () => {
                    setDetail(await getDocument(selected.document_id));
                    setDocuments((await listDocuments()).documents);
                  }}
                />
              </>
            }
          />
        ) : (
          <DocumentDetailSkeleton />
        )
      ) : documentsLoading ? (
        <DocumentListSkeleton />
      ) : (
        <DocumentList
          documents={documents}
          username={user.username}
          allGroups={allGroups}
          onSelect={selectDocument}
          onUpload={() => uploadForm.openUpload(null)}
        />
      )}
      <KnowledgeUpload
        form={uploadForm}
        allGroups={allGroups}
        isAdmin={user.is_admin}
        onSelect={selectDocument}
      />
      {!uploadForm.upload && error && (
        <div className="field-error knowledge-error">{error}</div>
      )}
    </section>
  );
}
