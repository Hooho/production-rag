import type { EvalMode } from "./evalAgentResults";
import type { EvalLaunchBody } from "./evalRunConfig";
import { request, requestEmpty } from "./request";

export type EvalConfigTemplate = {
  suite_names?: string[];
  corpus_names?: string[];
  issues?: string[];
  id: string;
  name: string;
  config: EvalLaunchBody & {
    mode: EvalMode;
    methods: ("dense" | "keyword" | "graph")[];
  };
  created_by: string;
  created: string;
  updated: string;
};
export function listEvalConfigTemplates() {
  return request<{ items: EvalConfigTemplate[] }>("/eval/config-templates");
}
export function saveEvalConfigTemplate(
  name: string,
  config: EvalLaunchBody,
  id?: string,
) {
  return request<{ id: string }>(
    `/eval/config-templates${id ? `/${encodeURIComponent(id)}` : ""}`,
    { method: id ? "PUT" : "POST", body: JSON.stringify({ name, config }) },
  );
}
export function deleteEvalConfigTemplate(id: string) {
  return requestEmpty(`/eval/config-templates/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
