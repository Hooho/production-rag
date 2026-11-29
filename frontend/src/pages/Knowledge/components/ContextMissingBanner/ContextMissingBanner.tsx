import type { DocumentStatus } from "../../../../types/api/documentTypes";

export function ContextMissingBanner({
  document,
  onRetry,
}: {
  document: DocumentStatus;
  onRetry: () => void;
}) {
  const missing = document.context_missing ?? 0;
  if (missing <= 0 || !document.status.startsWith("ready")) return null;
  const running = document.steps?.some(
    (step) => step.step_id === "context" && step.status === "running",
  );
  return (
    <div className="context-missing-banner">
      <span>
        有 {missing}{" "}
        个分片缺少上下文说明（没有生成、生成失败，或早期把模型的思考过程当成了说明），这些分片检索时少了补充的背景信息。
      </span>
      {document.contextual_enabled === false ? (
        <small>
          当前没有启用 Contextual Retrieval（需要
          MODEL_MODE=openai，且「系统管理 › RAG 配置」里「Contextual
          Retrieval」是打开的），启用后才能补全
        </small>
      ) : running ? (
        <small>正在补全中…</small>
      ) : document.can_edit !== false ? (
        <button className="secondary-button" onClick={onRetry}>
          补全 {missing} 个
        </button>
      ) : (
        <small>只有上传者可以补全</small>
      )}
    </div>
  );
}

// 展示独立的文档详情页，并把分块和处理流程拆成两个 Tab。
