import { request } from "./request";

// given：证据在不在交给回答模型的资料里（含父块扩展拼进来的相邻分片，旧记录没有）。
export type EvalEvidenceTarget = {
  chunk_id: string;
  position: number | null;
  title: string;
  quote: string;
};
export type EvalEvidenceGroup = {
  relations?: EvalRelationTarget[];
  label?: string;
  targets?: EvalEvidenceTarget[];
};
export type EvalEvidence = EvalEvidenceGroup & {
  graph_paths?: ("entity" | "global")[];
  relation_ids?: (string | null)[];
  graph_filter_reason?: string;
  filter_candidates?: {
    status: string;
    vector_rank?: number | null;
    keyword_rank?: number | null;
    rrf_rank?: number | null;
    rerank_probability?: number | null;
  }[];
  filter_stages?: string[];
  filter_reranked?: boolean;
  text: string;
  chunk_id: string | null;
  rrf_rank: number | null;
  rerank_rank: number | null;
  rerank_probability: number | null;
  source_id: string | null;
  status: string;
  given?: boolean;
  first_given?: boolean;
  // 怎么拿到的：direct 检索命中的那一片就含证据，extension 只在父块扩展拼进来的分片里（旧记录没有）。
  via?: "direct" | "extension" | "relation" | null;
};

export type EvalRelationTarget = {
  relation_id: string;
  build_id: string;
  source: string;
  target: string;
  category: string;
  description: string;
  evidence: string;
};
export type EvalScoringTarget = {
  title: string;
  position: number;
  fingerprint: string;
  quote: string;
  relations?: EvalRelationTarget[];
};
export type EvalScoringGroup = {
  label: string;
  targets: EvalScoringTarget[];
  relations?: EvalRelationTarget[];
};
export function listEvalTargetChunks() {
  return request<{ items: EvalScoringTarget[] }>("/eval/target-chunks");
}

// 证据原文所在的分片（评测语料当前的分片里现查）。match 是证据在正文里的起止位置；
// cut 是正文里开始没参与向量计算的位置（本地向量模型才有），null 表示没被截断或拿不到。
export type EvalEvidenceChunk = {
  chunk_id: string | null;
  title: string;
  position: number;
  heading: string | null;
  content: string;
  prefix: string | null;
  match: [number, number];
  chars: number;
  token_count: number | null;
  max_tokens?: number;
  truncated: boolean | null;
  cut: number | null;
};
export type EvalEvidenceLookup = {
  imported: boolean;
  cuts_available: boolean;
  items: { text: string; chunks: EvalEvidenceChunk[] }[];
};

export function locateEvalEvidence(texts: string[]) {
  return request<EvalEvidenceLookup>("/eval/evidence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });
}

export type EvalChunkOriginal = {
  chunk_id: string;
  position: number;
  title: string | null;
  heading: string | null;
  content: string;
};
export function getEvalChunkOriginal(chunkId: string) {
  return request<EvalChunkOriginal>(
    `/eval/chunks/${encodeURIComponent(chunkId)}`,
  );
}
