import type { EvalParamOptions } from "../types/api/evalRunConfig";

import { request } from "./request";

export function getEvalParamOptions() {
  return request<EvalParamOptions>("/eval/params");
}
