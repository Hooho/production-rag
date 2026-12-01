import { formatJsonOutput } from "../../../../utils/formatJsonOutput";
import { useEffect, useState } from "react";
import { listDocumentChunks } from "../../../../dao/documentChunks";
import type { DocumentChunkPage } from "../../../../types/api/documentChunks";
import type { ChunkGraphStatus } from "../../../../types/api/graphChunkTypes";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import {
  ExtractionSourceDetail,
  type ExtractionSource,
} from "./components/ExtractionSourceDetail/ExtractionSourceDetail";
import { Tag } from "../../../../components/Tag/Tag";
import { ExtractionTables } from "./components/ExtractionTables/ExtractionTables";

const FILTERS: [ChunkGraphStatus | null, string][] = [
  [null, "全部"],
  ["extracted", "成功"],
  ["reused", "复用"],
  ["failed", "失败"],
  ["pending", "未处理"],
  ["empty", "无实体"],
];

export function GraphChunkDetails({
  documentId,
  buildId,
  tick,
  busy,
  onClose,
  onOpenChunk,
}: {
  documentId: string;
  buildId: string;
  tick: number;
  busy: boolean;
  onClose: () => void;
  onOpenChunk: (chunkId: string, position: number) => void;
}) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ChunkGraphStatus | null>(null);
  const [data, setData] = useState<DocumentChunkPage | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sourceDetail, setSourceDetail] = useState<ExtractionSource | null>(
    null,
  );
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listDocumentChunks(documentId, page, 10, null, filter)
      .then((value) => {
        if (cancelled) return;
        if (value.graph?.build_id !== buildId) {
          setError("建图记录已切换，请关闭后重新打开详情。");
          return;
        }
        if (page > Math.max(1, value.total_pages)) {
          setPage(Math.max(1, value.total_pages));
          return;
        }
        setData(value);
        setError("");
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [documentId, buildId, page, filter, tick, busy]);
  return (
    <DetailDialog
      open
      title="分片抽取详情"
      onClose={onClose}
      className="graph-chunk-dialog"
    >
      <p className="graph-note">
        {data?.graph?.schema_name} · {data?.graph?.model} ·{" "}
        {data?.graph?.prompt_tag}
        <span role="status">{loading && data ? " · 正在更新…" : ""}</span>
      </p>
      <div className="graph-chunk-filters" aria-label="抽取状态筛选">
        {FILTERS.map(([value, label]) => (
          <button
            type="button"
            key={label}
            className={filter === value ? "active" : ""}
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value);
              setPage(1);
            }}
          >
            {value === "pending" && busy ? "处理中" : label}
            {value && data?.graph_counts ? ` ${data.graph_counts[value]}` : ""}
          </button>
        ))}
      </div>
      {busy && (
        <p className="graph-note">
          建图中，结果自动刷新；处理中包括排队等待和正在抽取的分片。每片完成后更新结果。
        </p>
      )}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : !data ? (
        <p className="graph-note">正在读取分片…</p>
      ) : (
        <>
          <div className="graph-chunk-results" aria-busy={loading}>
            {data.chunks.map((chunk) => {
              const graph = chunk.graph;
              const failed = graph?.status === "failed";
              const processing = !graph && busy;
              const label = !graph
                ? processing
                  ? "处理中"
                  : "未处理"
                : failed
                  ? "失败"
                  : graph.status === "reused"
                    ? "复用"
                    : "成功";
              return (
                <details className="graph-chunk-result" key={chunk.chunk_id}>
                  <summary>
                    <strong>第 {chunk.position + 1} 片</strong>
                    <Tag
                      size="sm"
                      tone={
                        failed
                          ? "danger"
                          : graph
                            ? "success"
                            : processing
                              ? "info"
                              : "neutral"
                      }
                    >
                      {processing && (
                        <span
                          className="graph-chunk-spinner"
                          aria-hidden="true"
                        />
                      )}
                      {label}
                    </Tag>
                    <span>
                      {failed
                        ? graph.error || "未记录失败原因"
                        : graph
                          ? `${graph.mentions.length} 个实体 · ${graph.relations.length} 条关系`
                          : processing
                            ? "正在抽取或排队等待…"
                            : "尚未记录抽取结果"}
                    </span>
                  </summary>
                  <div className="graph-chunk-result-body">
                    {failed ? (
                      <p className="field-error">
                        失败原因：{graph.error || "未记录失败原因"}
                      </p>
                    ) : graph ? (
                      <ExtractionTables
                        graph={graph}
                        onViewOriginal={(relation) =>
                          setSourceDetail({
                            title: `第 ${chunk.position + 1} 片 · 关系原文`,
                            text: chunk.content,
                            original: true,
                            evidence: relation.evidence,
                            names: [relation.source, relation.target],
                          })
                        }
                      />
                    ) : (
                      <p className="graph-note" role="status">
                        {processing
                          ? "分片处理中，完成后自动显示抽取结果。"
                          : "本片尚未完成抽取。"}
                      </p>
                    )}
                    {graph && (
                      <p className="graph-note">
                        {graph.status === "reused"
                          ? "复用已有结果"
                          : `Token：输入 ${graph.input_tokens ?? "—"} · 输出 ${graph.output_tokens ?? "—"}`}
                        {graph.duration_ms != null
                          ? ` · 耗时 ${(graph.duration_ms / 1000).toFixed(1)} 秒`
                          : ""}
                      </p>
                    )}
                    <div className="graph-chunk-source-actions">
                      <button
                        type="button"
                        className="link-button"
                        onClick={() =>
                          setSourceDetail({
                            title: `第 ${chunk.position + 1} 片 · 分片原文`,
                            text: chunk.content,
                            original: true,
                          })
                        }
                      >
                        分片原文
                      </button>
                      {graph?.prompt && (
                        <button
                          type="button"
                          className="link-button"
                          onClick={() =>
                            setSourceDetail({
                              title: `第 ${chunk.position + 1} 片 · 完整提示词`,
                              text: graph
                                .prompt!.map(
                                  (message) =>
                                    `【${message.role}】\n${message.content}`,
                                )
                                .join("\n\n"),
                              original: false,
                            })
                          }
                        >
                          发给模型的完整提示词
                        </button>
                      )}
                      {graph?.raw_output != null && (
                        <button
                          type="button"
                          className="link-button"
                          onClick={() =>
                            setSourceDetail({
                              title: `第 ${chunk.position + 1} 片 · 模型原始输出`,
                              text: formatJsonOutput(graph.raw_output),
                              original: false,
                            })
                          }
                        >
                          模型原始输出
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        onOpenChunk(chunk.chunk_id, chunk.position);
                      }}
                    >
                      查看分片详情
                    </button>
                  </div>
                </details>
              );
            })}
          </div>
          {data.chunks.length === 0 && (
            <p className="graph-note">没有符合当前状态的分片。</p>
          )}
          <div className="graph-pager">
            <span>
              共 {data.total} 片 · 第 {data.page} /{" "}
              {Math.max(1, data.total_pages)} 页
            </span>
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={loading || page <= 1}
              onClick={() => setPage(page - 1)}
            >
              上一页
            </button>
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={loading || page >= data.total_pages}
              onClick={() => setPage(page + 1)}
            >
              下一页
            </button>
          </div>
        </>
      )}
      {sourceDetail && (
        <ExtractionSourceDetail
          sourceDetail={sourceDetail}
          onClose={() => setSourceDetail(null)}
        />
      )}
    </DetailDialog>
  );
}
