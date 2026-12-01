import type { LabResult } from "../types/api/retrievalLab";
import { request } from "./request";

export function runRetrievalLab(
  question: string,
  comparison?: { baseline: string; graph: boolean; return_limit?: number },
) {
  return request<LabResult>("/retrieval-lab", {
    method: "POST",
    body: JSON.stringify({ question, ...comparison }),
  });
}
