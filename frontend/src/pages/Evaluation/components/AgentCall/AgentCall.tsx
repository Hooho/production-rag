import { type ChunkItem } from "../../utils/retrievalChunkItem";
import { useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { EvalAgentCall } from "../../../../types/api/evalAgentResults";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { AgentError } from "../AgentError/AgentError";
import { SearchParams } from "../SearchParams/SearchParams";
import { QueryExplanation } from "../QueryExplanation/QueryExplanation";
import { RawArguments } from "../RawArguments/RawArguments";
import { formatDuration as formatMs } from "../../../../utils/format";
import { Tag } from "../../../../components/Tag/Tag";
import { AgentCallEvidence } from "../AgentCallEvidence/AgentCallEvidence";

const TOOL_LABELS: Record<string, string> = {
  search_knowledge: "检索知识库",
  read_context: "读前后文",
  lookup_order: "查订单",
  query_data: "查业务数据",
};

const SEARCH_MODE_LABELS: Record<string, string> = {
  hybrid: "混合检索",
  vector: "向量检索",
  keyword: "关键词检索",
};

const CALL_STATUS: Record<string, string> = {
  ok: "",
  error: "出错",
  duplicate: "和之前的调用相同，没有执行",
  skipped: "预算用完，没有执行",
};

export function AgentCall({
  call,
  fresh,
  evidenceChunks,
  question,
  compact = false,
  onOpen,
}: {
  question: EvalQuestion;
  call: EvalAgentCall;
  fresh: Set<string>;
  evidenceChunks: Set<string>;
  // 总览里的紧凑卡片：只留三行，没有展开箭头，点整张卡片跳到所在轮次。
  compact?: boolean;
  onOpen?: () => void;
}) {
  const query = call.query ?? call.arguments.query;
  const rawExplanation = call.arguments.query_explanation;
  const rawTopK =
    rawExplanation &&
    typeof rawExplanation === "object" &&
    "top_k" in rawExplanation
      ? rawExplanation.top_k
      : undefined;
  const topK = call.top_k ?? call.arguments.top_k ?? rawTopK;
  const mode = call.mode ?? call.arguments.mode;
  const status = CALL_STATUS[call.status] ?? call.status;
  const hit = call.hits.length > 0;
  const executed = call.status === "ok" || call.status === "error";
  // 默认只显示标题、查询和参数三行；查询说明、计分项命中和分片等细节点箭头展开。出错的调用默认展开，方便看原因。
  const [open, setOpen] = useState(Boolean(call.error));
  const newCount = call.new_chunks ?? fresh.size;
  let items: ChunkItem[] = [];
  if (call.results)
    items = call.results.map((result) => ({
      key: `${call.call}-${result.evidence_id}`,
      id: result.evidence_id,
      chunkId: result.chunk_id,
      position: result.position ?? null,
      parts: result.parent_chunk_ids,
      evidenceParts: new Set(
        (result.parent_chunk_ids ?? []).filter((chunkId) =>
          evidenceChunks.has(chunkId),
        ),
      ),
      title: result.title,
      heading: result.heading ?? null,
      text: result.text,
      relevance: result.relevance,
      low: result.low_relevance,
      hit: result.hits.length > 0,
      fresh: Boolean(result.chunk_id) && fresh.has(result.chunk_id as string),
      snapshotNote: call.full_text
        ? undefined
        : "历史记录仅保存正文摘要，可能不完整。",
    }));
  else if (call.name === "read_context" && call.text)
    items = [
      {
        key: `${call.call}-read`,
        id: `${call.source_id ?? ""} ${call.direction === "before" ? "前文" : "后文"}`,
        position: call.positions?.length ? call.positions[0] : null,
        chunkId: call.chunk_ids[0] ?? null,
        fresh: call.chunk_ids.some((chunkId) => fresh.has(chunkId)),
        title: null,
        heading: null,
        text: call.text,
        hit: (call.read_hits ?? []).length > 0,
        snapshotNote: call.full_text
          ? undefined
          : "历史记录仅保存正文摘要，可能不完整。",
      },
    ];
  return (
    <div
      className={`ag-call ${call.status !== "ok" ? "is-off" : ""} ${hit ? "is-hit" : ""} ${compact ? "is-compact" : ""}`}
      {...(compact && onOpen
        ? {
            role: "button",
            tabIndex: 0,
            title: "查看这一轮的详情",
            onClick: onOpen,
            onKeyDown: (event: ReactKeyboardEvent) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onOpen();
              }
            },
          }
        : {})}
    >
      {/* 标题行放结果（耗时、命中、新增）；下面一行是检索的问题，再下一行是参数。 */}
      <div className="ag-call-head">
        <span className="ag-tool">
          第 {call.call} 次 · {TOOL_LABELS[call.name] ?? call.name}
        </span>
        {call.duration_ms !== undefined && call.duration_ms !== null && (
          <Tag outline plain>
            耗时 {formatMs(call.duration_ms)}
          </Tag>
        )}
        {hit ? (
          <Tag tone="success" dot>
            命中计分项 {call.hits.map((index) => index + 1).join("、")}
          </Tag>
        ) : executed &&
          (call.name === "search_knowledge" || call.name === "read_context") ? (
          <Tag tone="danger" plain>
            没命中计分项
          </Tag>
        ) : null}
        {executed &&
          (call.name === "search_knowledge" || call.name === "read_context") &&
          (newCount > 0 ? (
            <Tag>新增 {newCount} 片</Tag>
          ) : (
            <Tag tone="warning" title="这次拿回的分块，前面的调用都已经拿到过">
              无新增
            </Tag>
          ))}
        {!compact && (
          <button
            type="button"
            className={`ag-call-toggle ${open ? "is-open" : ""}`}
            aria-expanded={open}
            aria-label={open ? "收起这次调用的详情" : "展开这次调用的详情"}
            title={open ? "收起详情" : "展开详情"}
            onClick={() => setOpen(!open)}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path
                d="M4 6l4 4 4-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>
      {call.name === "search_knowledge" && typeof query === "string" ? (
        <>
          <div className="ag-call-query">
            <strong className="ag-query-title">Agent 查询</strong>
            <span>{query}</span>
          </div>
          <SearchParams
            values={[
              typeof mode === "string"
                ? (SEARCH_MODE_LABELS[mode] ?? mode)
                : "默认检索",
              `Top K ${typeof topK === "number" ? topK : "—"}`,
            ]}
          />
        </>
      ) : call.name === "read_context" && call.source_id ? (
        <div className="ag-call-query">
          {call.source_id} 的{call.direction === "before" ? "前文" : "后文"}
        </div>
      ) : (
        <div className="ag-call-query">
          <code>{JSON.stringify(call.arguments)}</code>
        </div>
      )}
      {open && !compact && (
        <div className="ag-call-detail">
          {(call.name === "search_knowledge" ||
            call.name === "read_context") && (
            <QueryExplanation call={call} question={question} />
          )}
          {call.error && (
            <>
              <AgentError title="工具调用出错" message={call.error} />
              <RawArguments value={call.arguments} />
            </>
          )}
          {status && <div className="ag-call-meta">{status}</div>}
          {call.error?.includes("依据此前返回资料时") && (
            <p className="ag-muted">
              这是当次运行保存的校验错误。修复不会改写历史结果，需重新运行评测确认检索结果。
            </p>
          )}
          {call.note && call.status !== "ok" && (
            <div className="ag-call-meta">{call.note}</div>
          )}
          {(call.results || call.name === "read_context") && (
            <AgentCallEvidence question={question} call={call} items={items} />
          )}
        </div>
      )}
    </div>
  );
}

// ---------- 专项评测里的 Agent ----------
