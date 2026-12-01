import type { InspectionDiagnosisCategory } from "../../../types/api/inspectionDetails";

export const DIAGNOSIS_ORDER: InspectionDiagnosisCategory[] = [
  "permission",
  "routing",
  "retrieval",
  "content",
  "out_of_scope",
  "answerable",
  "unknown",
];
export const FEEDBACK_REASONS: Record<string, string> = {
  wrong: "答错了",
  incomplete: "没答全",
  missed: "资料里有却说找不到",
  citation: "引用不对",
  other: "其他",
};
export const TRIGGERS: Record<string, string> = {
  cli: "命令行",
  api: "手动",
  schedule: "定时",
};
