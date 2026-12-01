import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { EvalRun } from "../../../types/api/evalRuns";

type ChunkComparisonStage = {
  key: string;
  label: string;
  returned: number;
  hits: number;
  enabled: boolean;
};

// 从每道题的诊断记录汇总细粒度检索阶段，保持“返回 chunk”和“命中 chunk”使用同一口径。
export function summarizeChunkStages(run: EvalRun) {
  const answerable = (run.questions ?? []).filter(
    (question) => question.answerable && question.diagnostics,
  );
  if (answerable.length === 0) return null;
  const poolSize = run.config.pool_size ?? 20;
  const returnLimit = run.config.return_limit ?? 6;
  const rows: ChunkComparisonStage[] = [
    { key: "dense", label: "向量检索", returned: 0, hits: 0, enabled: false },
    {
      key: "keyword",
      label: "关键词检索",
      returned: 0,
      hits: 0,
      enabled: false,
    },
    { key: "fused", label: "融合召回", returned: 0, hits: 0, enabled: true },
    {
      key: "top",
      label: `重排结果（前 ${returnLimit}）`,
      returned: 0,
      hits: 0,
      enabled: true,
    },
    { key: "final", label: "阈值过滤后", returned: 0, hits: 0, enabled: true },
  ];
  let expectedChunks = 0;
  let evidenceTotal = 0;
  for (const question of answerable) {
    const diagnostics = question.diagnostics;
    if (!diagnostics) continue;
    const expectedIds = new Set(
      question.evidence.flatMap(
        (evidence) =>
          evidence.targets?.map((target) => target.chunk_id) ??
          (evidence.chunk_id ? [evidence.chunk_id] : []),
      ),
    );
    expectedChunks += expectedIds.size;
    evidenceTotal += question.evidence.length;
    const denseIds = new Set(
      diagnostics.lists
        .filter((list) => list.method === "dense")
        .flatMap((list) => list.hits.map((hit) => hit.chunk_id)),
    );
    const keywordIds = new Set(
      diagnostics.lists
        .filter((list) => list.method === "keyword")
        .flatMap((list) => list.hits.map((hit) => hit.chunk_id)),
    );
    const stageIds: Record<string, Set<string>> = {
      dense: denseIds,
      keyword: keywordIds,
      fused: new Set(
        diagnostics.candidates.map((candidate) => candidate.chunk_id),
      ),
      top: new Set(
        stageCandidates(question, "top", poolSize, returnLimit).map(
          (candidate) => candidate.chunk_id,
        ),
      ),
      final: new Set(
        stageCandidates(question, "final", poolSize, returnLimit).map(
          (candidate) => candidate.chunk_id,
        ),
      ),
    };
    for (const row of rows) {
      const ids = stageIds[row.key];
      row.returned += ids.size;
      for (const id of expectedIds) if (ids.has(id)) row.hits += 1;
      if (row.key === "dense" || row.key === "keyword")
        row.enabled = row.enabled || ids.size > 0;
    }
  }
  return {
    rows,
    expectedChunks,
    evidenceTotal,
    answerableQuestions: answerable.length,
  };
}

export type ChunkStage = "pool" | "top" | "final";

// 按真实排序和最终状态取出一道题在不同阶段看到的 chunk，展开题目时用于核对具体内容。
export function stageCandidates(
  question: EvalQuestion,
  stage: ChunkStage,
  poolSize: number,
  returnLimit: number,
) {
  const candidates = [...(question.diagnostics?.candidates ?? [])];
  // 交给重排的候选：新记录按 pool_via（RRF 名次进的 + 只被图找到、按图名次进的），旧记录按 RRF 前 poolSize 名。
  const marked = candidates.some((candidate) => candidate.pool_via);
  const pool = candidates
    .filter((candidate) =>
      marked ? Boolean(candidate.pool_via) : candidate.rrf_rank <= poolSize,
    )
    .sort((left, right) => left.rrf_rank - right.rrf_rank);
  if (stage === "pool") return pool;
  if (stage === "top")
    return pool
      .sort(
        (left, right) =>
          (left.rerank_rank ?? left.rrf_rank) -
          (right.rerank_rank ?? right.rrf_rank),
      )
      .slice(0, returnLimit);
  return candidates
    .filter((candidate) => candidate.status === "returned")
    .sort((left, right) =>
      (left.source_id ?? "").localeCompare(right.source_id ?? ""),
    );
}
