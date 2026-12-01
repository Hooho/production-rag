import type { Meta } from "./types";
import { retrieval } from "./retrieval";
import { graph } from "./graph";
import { answerAndChunking } from "./answerAndChunking";
import { memoryAndSecurity } from "./memoryAndSecurity";
import { inspectionAndGeneral } from "./inspectionAndGeneral";

export const META: Record<string, Meta> = {
  ...retrieval,
  ...graph,
  ...answerAndChunking,
  ...memoryAndSecurity,
  ...inspectionAndGeneral,
};

// 参数的中文名（评测记录里提示「参数改过」时用）。
export function settingLabel(key: string) {
  return META[key]?.label ?? key;
}
