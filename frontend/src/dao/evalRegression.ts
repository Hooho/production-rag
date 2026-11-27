import { request, requestEmpty } from "./request";

// ---- 线上回归集 ----
// 管理员自建的评测集，题目多数从知识巡检加入，按提问人的权限在线上知识库里跑。
export type EvalSetExpect = "answer" | "refuse";
export type EvalSetKind = "retrieval" | "generation";
export type EvalSetRunSummary = {
  total?: number;
  done?: number;
  passed?: number;
  failed?: number;
  pass_rate?: number | null;
  by_expect?: Partial<Record<EvalSetExpect, { total: number; passed: number }>>;
  previous?: { id: string; started: string } | null;
  changes?: Partial<Record<"fixed" | "regressed" | "new", number>>;
};
export type EvalSetLatest = {
  id: string;
  status: string;
  summary: EvalSetRunSummary;
  started: string;
  finished: string | null;
};
export type EvalSetBrief = {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  created: string;
  updated: string;
  item_count: number;
  latest: Partial<Record<EvalSetKind, EvalSetLatest>>;
};
export type EvalSetDocument = {
  doc_key: string;
  title: string;
  score?: number | null;
};
export type EvalSetItem = {
  id: string;
  set_id: string;
  question: string;
  asker: string;
  expect: EvalSetExpect;
  expect_label: string;
  documents: EvalSetDocument[];
  reference_answer: string | null;
  note: string | null;
  issue_id: string | null;
  created_by: string;
  created: string;
};
export type EvalSetRun = {
  id: string;
  set_id: string;
  kind: EvalSetKind;
  kind_label: string;
  status: "running" | "completed" | "failed" | "interrupted";
  triggered_by: string | null;
  summary: EvalSetRunSummary;
  error: string | null;
  started: string;
  finished: string | null;
};
export type EvalSetResult = {
  item_id: string;
  question: string;
  asker: string;
  expect: EvalSetExpect;
  passed: boolean;
  reason: string;
  top_score?: number | null;
  documents?: EvalSetDocument[];
  route?: string;
  refused?: boolean;
  answer?: string;
  judge?: { correctness?: number; correctness_reason?: string } | null;
  change?: "fixed" | "regressed" | "new";
  error?: boolean;
};
export type EvalSetRunFull = EvalSetRun & { results: EvalSetResult[] };
export type EvalSetFull = EvalSetBrief & {
  items: EvalSetItem[];
  runs: EvalSetRun[];
};
export type EvalSetItemInput = {
  question: string;
  asker: string;
  expect: EvalSetExpect;
  documents?: string[];
  reference_answer?: string | null;
  note?: string | null;
  issue_id?: string | null;
};

export function listEvalSets() {
  return request<{ items: EvalSetBrief[] }>("/eval/sets");
}

export function createEvalSet(name: string, description?: string) {
  return request<EvalSetFull>("/eval/sets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description }),
  });
}

export function getEvalSet(setId: string) {
  return request<EvalSetFull>(`/eval/sets/${encodeURIComponent(setId)}`);
}

export function updateEvalSet(
  setId: string,
  payload: { name?: string; description?: string },
) {
  return request<EvalSetFull>(`/eval/sets/${encodeURIComponent(setId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteEvalSet(setId: string) {
  return requestEmpty(`/eval/sets/${encodeURIComponent(setId)}`, {
    method: "DELETE",
  });
}

export function addEvalSetItems(setId: string, items: EvalSetItemInput[]) {
  return request<{ items: EvalSetItem[] }>(
    `/eval/sets/${encodeURIComponent(setId)}/items`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    },
  );
}

export function updateEvalSetItem(
  setId: string,
  itemId: string,
  item: EvalSetItemInput,
) {
  return request<EvalSetItem>(
    `/eval/sets/${encodeURIComponent(setId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    },
  );
}

// 编辑题目时可选的期望文档（所有文档的当前版本）。
export function listEvalDocuments() {
  return request<{
    documents: { doc_key: string; title: string; owner: string }[];
  }>("/eval/documents");
}

export function deleteEvalSetItem(setId: string, itemId: string) {
  return requestEmpty(
    `/eval/sets/${encodeURIComponent(setId)}/items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" },
  );
}

export function startEvalSetRun(setId: string, kind: EvalSetKind) {
  return request<{ id: string; status: string }>(
    `/eval/sets/${encodeURIComponent(setId)}/runs`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    },
  );
}

export function getEvalSetRun(setId: string, runId: string) {
  return request<EvalSetRunFull>(
    `/eval/sets/${encodeURIComponent(setId)}/runs/${encodeURIComponent(runId)}`,
  );
}
