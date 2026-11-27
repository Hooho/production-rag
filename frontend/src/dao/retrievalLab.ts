import { request } from "./request";

export type LabItem = {
  chunk_id: string;
  title: string;
  summary: string;
  methods: string[];
};

export type LabResult = {
  baseline: string;
  graph: boolean;
  return_limit: number | null;
  token_budget: number | null;
  items: LabItem[];
};

export function runRetrievalLab(
  question: string,
  comparison?: { baseline: string; graph: boolean; return_limit?: number },
) {
  return request<LabResult>("/retrieval-lab", {
    method: "POST",
    body: JSON.stringify({ question, ...comparison }),
  });
}
