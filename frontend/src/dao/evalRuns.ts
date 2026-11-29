import type {
  EvalRunBrief,
  EvalRun,
  EvalComparison,
  EvalSuite,
} from "../types/api/evalRuns";

import type { EvalMode } from "../types/api/evalAgentResults";

import type { EvalParams } from "../types/api/evalRunConfig";

import { request } from "./request";

export function listEvalRuns() {
  return request<{
    runs: EvalRunBrief[];
    running: string | null;
    suites: EvalSuite[];
  }>("/eval/runs");
}

export function getEvalRun(runId: string) {
  return request<EvalRun>(`/eval/runs/${encodeURIComponent(runId)}`);
}

export function saveEvalRunNote(runId: string, note: string) {
  return request<{
    id: string;
    note: string;
    note_updated: string;
    note_updated_by: string;
  }>(`/eval/runs/${encodeURIComponent(runId)}/note`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note }),
  });
}

// 删除单条已经完成或失败的评测记录，服务端会拒绝删除正在运行的记录。
export function deleteEvalRun(runId: string) {
  return request<{ id: string; deleted: boolean }>(
    `/eval/runs/${encodeURIComponent(runId)}`,
    {
      method: "DELETE",
    },
  );
}

export function compareEvalRuns(base: string, target: string) {
  return request<EvalComparison>(
    `/eval/compare?base=${encodeURIComponent(base)}&target=${encodeURIComponent(target)}`,
  );
}

// 在界面上发起一次评测：调参评测按 split 选开发集或留出集；专项评测按 suite_ids 选专项。
// corpusIds：用评测语料库里的哪几份语料；不传（或空）就是全部。
export function startEvalRun(
  kind: "retrieval" | "generation",
  split: string,
  suites: string[],
  modes: EvalMode[] = ["fixed"],
  corpusIds: string[] = [],
  params: EvalParams = {},
) {
  return request<{ id: string; status: string }>("/eval/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      split,
      suites,
      modes,
      corpus_ids: corpusIds,
      params,
    }),
  });
}

// 按某条记录保存的配置重新跑一次，返回新记录的编号。
export function rerunEvalRun(runId: string) {
  return request<{ id: string; status: string }>(
    `/eval/runs/${encodeURIComponent(runId)}/rerun`,
    { method: "POST" },
  );
}

export function startSpecialRun(
  suiteIds: string[],
  compareMemory = false,
  modes: EvalMode[] = ["fixed"],
  corpusIds: string[] = [],
  params: EvalParams = {},
) {
  return request<{ id: string; status: string }>("/eval/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: "special",
      suite_ids: suiteIds,
      compare_memory: compareMemory,
      modes,
      corpus_ids: corpusIds,
      params,
    }),
  });
}
