import type {
  EvalScoringTarget,
  EvalEvidenceLookup,
  EvalChunkOriginal,
} from "../types/api/evalEvidence";
import { request } from "./request";

export function listEvalTargetChunks() {
  return request<{ items: EvalScoringTarget[] }>("/eval/target-chunks");
}

export function locateEvalEvidence(texts: string[]) {
  return request<EvalEvidenceLookup>("/eval/evidence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });
}

export function getEvalChunkOriginal(chunkId: string) {
  return request<EvalChunkOriginal>(
    `/eval/chunks/${encodeURIComponent(chunkId)}`,
  );
}
