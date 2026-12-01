import type { EvalScoringTarget } from "../../../../types/api/evalEvidence";

export const targetKey = (target: EvalScoringTarget) =>
  `${target.title}:${target.position}:${target.fingerprint}`;
