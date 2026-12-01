import type { ShowToast } from "../../types/toast";
import { useEffect, useMemo, useState } from "react";
import {
  buildDocumentGraph,
  buildGraphBatch,
  estimateDocumentGraph,
} from "../../dao/graphBuild";
import type { GraphEstimate } from "../../types/api/graphBuild";
import { GraphOptions } from "../GraphOptions/GraphOptions";
import type { GraphChoice } from "../../types/graphOptions";

// 建图对话框：一份文档时显示预估（要新抽取几片、能复用几片，也就是要调用模型几次）；多份时批量建图。
export function GraphBuildDialog({
  documentIds,
  title,
  onClose,
  onStarted,
  onToast,
}: {
  documentIds: string[];
  title: string;
  onClose: () => void;
  onStarted: () => void;
  onToast: ShowToast;
}) {
  const [choice, setChoice] = useState<GraphChoice>({
    schema_id: null,
    provider: null,
    model: null,
  });
  const [estimate, setEstimate] = useState<GraphEstimate | null>(null);
  const [estimateError, setEstimateError] = useState("");
  const [busy, setBusy] = useState(false);
  const single = documentIds.length === 1 ? documentIds[0] : null;
  const ready = Boolean(choice.schema_id);
  const estimateKey = useMemo(
    () => `${choice.schema_id}|${choice.provider}|${choice.model}`,
    [choice],
  );
  useEffect(() => {
    if (!single || !ready) return;
    let cancelled = false;
    setEstimate(null);
    setEstimateError("");
    estimateDocumentGraph(
      single,
      choice.schema_id,
      choice.provider,
      choice.model,
    )
      .then((value) => !cancelled && setEstimate(value))
      .catch((reason: Error) => !cancelled && setEstimateError(reason.message));
    return () => {
      cancelled = true;
    };
  }, [single, estimateKey]);

  async function submit() {
    setBusy(true);
    const body = {
      schema_id: choice.schema_id,
      llm: choice.provider
        ? { provider: choice.provider, model: choice.model }
        : null,
    };
    try {
      if (single) {
        await buildDocumentGraph(single, body);
        onToast(
          "success",
          "已开始建图，抽取进度会显示在这里，处理流程里也能看到。",
        );
      } else {
        const result = await buildGraphBatch(documentIds, body);
        const skipped = result.skipped
          .map((item) => `《${item.title ?? item.document_id}》${item.reason}`)
          .join("；");
        onToast(
          result.started.length > 0 ? "success" : "error",
          `已开始 ${result.started.length} 份文档的建图${skipped ? `；没有开始的：${skipped}` : ""}`,
        );
      }
      onStarted();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="upload-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="upload-modal graph-dialog">
        <div className="upload-modal-heading">
          <div>
            <h2>建图</h2>
            <p>{title}</p>
          </div>
          <button className="upload-modal-close" onClick={onClose}>
            ×
          </button>
        </div>
        <GraphOptions value={choice} onChange={setChoice} />
        {single && (
          <div className="graph-dialog-estimate">
            {estimateError ? (
              <p className="graph-estimate is-warn">{estimateError}</p>
            ) : estimate ? (
              <p
                className={`graph-estimate ${estimate.to_extract > 0 ? "" : "is-warn"}`}
              >
                共 {estimate.total} 个分片：可以复用以前的抽取结果{" "}
                {estimate.reusable} 个，需要调用模型 {estimate.to_extract} 次（
                {estimate.prompt_tag}）。
                {estimate.to_extract === 0
                  ? "分片、清单、模型和提示词都没变，这次不会调用模型。"
                  : ""}
              </p>
            ) : (
              <p className="graph-note">正在预估…</p>
            )}
          </div>
        )}
        {!single && (
          <p className="graph-note">
            共 {documentIds.length}{" "}
            份文档，每份文档都按上面的清单和模型建图；没处理完、正在建图的会跳过并说明原因。
          </p>
        )}
        <div className="upload-modal-actions">
          <button className="secondary-button" onClick={onClose}>
            取消
          </button>
          <button
            className="primary-button"
            disabled={busy || !ready || Boolean(single && estimateError)}
            onClick={() => void submit()}
          >
            {busy ? "提交中…" : "开始建图 →"}
          </button>
        </div>
      </div>
    </div>
  );
}
