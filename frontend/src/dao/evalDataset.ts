import type {
  EvalItem,
  EvalDataset,
  EvalPreludeTurn,
} from "../types/api/evalDataset";
import type { EvalScoringGroup } from "../types/api/evalEvidence";
import type { Source } from "../types/api/chat";
import { request } from "./request";

export function getEvalDataset() {
  return request<EvalDataset>("/eval/dataset");
}

// 手动写入一道题；服务端负责生成编号、校验证据并标记为已人工录入。
export function addEvalDatasetItem(
  payload: Omit<EvalItem, "id" | "origin" | "reviewed">,
) {
  return request<EvalItem>("/eval/dataset/items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// 同义改写一次提交两个问法；服务端落盘为两条独立题目，并返回共享的题对编号。
export function addEvalDatasetPair(payload: {
  original_question: string;
  paraphrase_question: string;
  answerable: boolean;
  evidence: string[];
  evidence_groups?: EvalScoringGroup[];
  reference_answer: string;
  split: string;
}) {
  return request<{ pair_id: string; items: EvalItem[] }>(
    "/eval/dataset/pairs",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

// 审核通过一道题；服务端持久化状态，之后它才会进入实际评测范围。
export function reviewEvalDatasetItem(itemId: string) {
  return request<EvalItem>(
    `/eval/dataset/items/${encodeURIComponent(itemId)}/review`,
    {
      method: "POST",
    },
  );
}

// 请求大模型起草评测题；返回的题目会被服务端标记为待人工审核。
export function generateEvalDatasetItems(payload: {
  count: number;
  split: string;
  type?: string | null;
}) {
  return request<{ items: EvalItem[] }>("/eval/dataset/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function generateEvalPrelude(
  question: string,
  prelude: EvalPreludeTurn[],
  corpusIds: string[],
) {
  return request<{ answer: string; sources: Source[] }>(
    "/eval/prelude/answer",
    {
      method: "POST",
      body: JSON.stringify({ question, prelude, corpus_ids: corpusIds }),
    },
  );
}

export function saveEvalDatasetPrelude(
  itemId: string,
  prelude: EvalPreludeTurn[],
) {
  return request<EvalItem>(
    `/eval/dataset/items/${encodeURIComponent(itemId)}/prelude`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prelude }),
    },
  );
}
