import type { RuntimeSettingValue } from "./runtimeSettings";
import type { EvalMode } from "./evalAgentResults";
import type {
  EvalParams,
  EvalEffective,
  EvalLaunchBody,
} from "./evalRunConfig";
import type { EvalRunBrief, EvalRun } from "./evalRuns";
import { request } from "./request";

// 批次报告：各组的状态和改了哪些参数、各组配置不同的项，以及每组的完整结果（还没跑完的组是 null）。
// 前端用单次评测同一套报告组件，一组配置的一个模式一列。
export type EvalBatchReport = {
  id: string;
  name: string;
  created: string;
  arms: {
    id: string;
    label: string;
    status: EvalRunBrief["status"];
    progress: { done: number; total: number } | null;
    error: string | null;
    params: EvalParams;
    kind?: EvalRunBrief["kind"];
    modes?: EvalMode[];
    methods?: string[];
    effective?: EvalEffective;
    attempts?: { status: string; error?: string; finished?: string }[];
  }[];
  config_diff: { key: string; values: (RuntimeSettingValue | null)[] }[];
  runs: (EvalRun | null)[];
};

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
