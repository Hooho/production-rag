import type { GraphExperiment } from "../types/api/graphExperiments";
import { request } from "./request";

export const listGraphExperiments = () =>
  request<{ items: Omit<GraphExperiment, "data">[] }>("/graph/experiments");
export const getGraphExperiment = (id: string) =>
  request<GraphExperiment>(`/graph/experiments/${id}`);
export const getGraphExperimentOptions = () =>
  request<{ references: { id: string; title: string; number: number }[] }>(
    "/graph/experiments/options",
  );
export const createGraphExperiment = (payload: {
  text: string;
  schema_id: string | null;
  llm: { provider: string; model: string } | null;
  prompt_version: number | null;
  reference_id: string | null;
}) =>
  request<GraphExperiment>("/graph/experiments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
export const retryGraphExperiment = (id: string) =>
  request<GraphExperiment>(`/graph/experiments/${id}/retry`, {
    method: "POST",
  });
