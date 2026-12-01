import type {
  EvalSetKind,
  EvalSetBrief,
  EvalSetItem,
  EvalSetRunFull,
  EvalSetFull,
  EvalSetItemInput,
} from "../types/api/evalRegression";
import { request, requestEmpty } from "./request";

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
