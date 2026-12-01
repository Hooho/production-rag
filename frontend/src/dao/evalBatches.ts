import type { EvalBatchReport } from "../types/api/evalBatches";

import type { EvalLaunchBody } from "../types/api/evalRunConfig";

import { request } from "./request";

export function startEvalBatch(name: string, configs: EvalLaunchBody[]) {
  return request<{ id: string; runs: string[] }>("/eval/batches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, configs }),
  });
}

// 按某个批次报告保存的配置整批重新跑一次，返回新批次的编号和其中的记录编号。
export function rerunEvalBatch(batchId: string) {
  return request<{ id: string; runs: string[] }>(
    `/eval/batches/${encodeURIComponent(batchId)}/rerun`,
    { method: "POST" },
  );
}

export function getEvalBatch(batchId: string) {
  return request<EvalBatchReport>(
    `/eval/batches/${encodeURIComponent(batchId)}`,
  );
}

export function retryEvalArm(batchId: string, runId: string) {
  return request<{ id: string; run_id: string }>(
    `/eval/batches/${batchId}/arms/${runId}/retry`,
    { method: "POST" },
  );
}
