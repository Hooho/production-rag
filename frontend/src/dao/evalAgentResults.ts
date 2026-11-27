import type {
  RetrievalCandidate,
  RetrievalDiagnosticsData,
} from "./retrievalTypes";
import type { EvalEvidenceGroup } from "./evalEvidence";
import type { EvalMaterial, EvalGraphHits } from "./evalRetrievalResults";

// Agent 检索评测（app/evaluation/agent_retrieval.py）：只看最后命中，口径和固定流程的过滤后 Recall 一致。
export type EvalMode = "fixed" | "agent";
export type EvalCompareKey = "both" | "fixed_only" | "agent_only" | "neither";
export type EvalAgentResult = {
  vector_rank?: number | null;
  keyword_rank?: number | null;
  rerank_score?: number | null;
  retrieval_recorded?: boolean;
  evidence_id: string;
  title: string | null;
  heading?: string | null;
  chunk_id: string | null;
  position?: number | null;
  parent_chunk_ids?: string[];
  relevance: number | null;
  low_relevance: boolean;
  text: string;
  hits: number[];
  main_hits?: number[];
};
export type AgentQueryExplanation = {
  purpose: string;
  basis: ("user_question" | "previous_results" | "hypothesis")[];
  references: { source_id: string; quote: string }[];
  assumptions: string[];
};
export type EvalAgentCall = {
  retrieval_diagnostics?: Omit<RetrievalDiagnosticsData, "candidates"> & {
    candidates: (RetrievalCandidate & {
      hits?: number[];
      agent_status?: string;
    })[];
  };
  retrieval_stats?: {
    relevance_filter?: string;
    min_score?: number | null;
    fallback_used?: boolean;
    fallback_min_score?: number | null;
  };
  query_explanation?: AgentQueryExplanation;
  full_text?: boolean;
  call: number;
  round: number | null;
  name: string;
  arguments: Record<string, unknown>;
  // ok / error 是执行了的调用；duplicate（和之前完全相同，没执行）、skipped（预算用完）只有说明。
  status: string;
  // 这次工具调用的耗时（旧记录没有）。
  duration_ms?: number | null;
  chunk_ids: string[];
  hits: number[];
  query?: string;
  mode?: string;
  top_k?: number;
  results?: EvalAgentResult[];
  source_id?: string;
  direction?: string;
  text?: string;
  read_hits?: number[];
  positions?: number[];
  // 这次调用新拿到的分块数（之前的调用没拿到过的）；0 表示白查了。旧记录没有，页面按 chunk_ids 现算。
  new_chunks?: number;
  note?: string;
  error?: string;
};
export type EvalAgentRound = {
  round: number | null;
  kind: string;
  reasoning: string;
  content: string;
  error?: string | null;
  duration_ms?: number | null;
};
export type EvalAgentQuestion = {
  graph_hits?: EvalGraphHits | null;
  round_logs?: EvalAgentRound[];
  // 交给模型的资料：资料池里全部资料（旧记录没有）。
  material?: EvalMaterial;
  question_sent: string;
  status: string;
  error: string | null;
  latency_ms: number;
  // 检索耗时（发起工具调用的那几轮）和写回答耗时，两者加起来是 latency_ms（旧记录没有）。
  search_ms?: number;
  answer_ms?: number;
  recall: number | null;
  // chunk_ids：证据在知识库里所属的分块（旧记录没有）。
  // positions：同一顺序的分块序号（从 0 开始，页面显示「第 N 片」）。
  evidence: (EvalEvidenceGroup & {
    text: string;
    chunk_ids?: string[];
    positions?: (number | null)[];
    found: boolean;
    where: { call: number; evidence_id: string | null }[];
    via?: "direct" | "extension" | "context" | null;
  })[];
  calls: EvalAgentCall[];
  returned: number;
  searches: number;
  empty_searches: number;
  // 一个新分块都没拿到的检索次数（旧记录没有）。
  wasted_searches?: number;
  queries: (string | null)[];
  reads: number;
  duplicates: number;
  tool_calls: number;
  rounds: number;
  stop_reason: string | null;
  forced: boolean;
  citation_retried: boolean;
  prompt_tokens: number;
  completion_tokens: number;
  cached_tokens: number;
  answer: string;
};
