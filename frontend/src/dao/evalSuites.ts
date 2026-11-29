import type {
  EvalSuiteMethod,
  EvalSuiteSearchMode,
  EvalSuiteBrief,
  EvalSuiteFull,
  EvalSuiteItemInput,
} from "../types/api/evalSuites";

import { request } from "./request";

export function listEvalSuites() {
  return request<{
    items: EvalSuiteBrief[];
    methods: Record<EvalSuiteMethod, string>;
  }>("/eval/suites");
}

export function getEvalSuite(suiteId: string) {
  return request<EvalSuiteFull>(`/eval/suites/${encodeURIComponent(suiteId)}`);
}

export function createEvalSuite(payload: {
  name: string;
  description?: string;
  method: EvalSuiteMethod;
  search_mode?: EvalSuiteSearchMode;
}) {
  return request<EvalSuiteFull>("/eval/suites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateEvalSuite(
  suiteId: string,
  payload: {
    name: string;
    description?: string;
    method: EvalSuiteMethod;
    search_mode?: EvalSuiteSearchMode;
  },
) {
  return request<EvalSuiteFull>(`/eval/suites/${encodeURIComponent(suiteId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteEvalSuite(suiteId: string) {
  return request<{ id: string; deleted: boolean }>(
    `/eval/suites/${encodeURIComponent(suiteId)}`,
    { method: "DELETE" },
  );
}

export function addEvalSuiteItem(suiteId: string, payload: EvalSuiteItemInput) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export function updateEvalSuiteItem(
  suiteId: string,
  itemId: string,
  payload: EvalSuiteItemInput,
) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export function setEvalSuiteItemEnabled(
  suiteId: string,
  itemId: string,
  enabled: boolean,
) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items/${encodeURIComponent(itemId)}/enabled`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    },
  );
}

export function deleteEvalSuiteItem(suiteId: string, itemId: string) {
  return request<EvalSuiteFull>(
    `/eval/suites/${encodeURIComponent(suiteId)}/items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" },
  );
}
