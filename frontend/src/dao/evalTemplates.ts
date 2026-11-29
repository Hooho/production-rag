import type { EvalConfigTemplate } from "../types/api/evalTemplates";

import type { EvalLaunchBody } from "../types/api/evalRunConfig";
import { request, requestEmpty } from "./request";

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
