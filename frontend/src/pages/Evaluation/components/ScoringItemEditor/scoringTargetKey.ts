import type { EvalScoringTarget } from "../../../../dao/evalEvidence";

export const targetKey = (target: EvalScoringTarget) =>
  `${target.title}:${target.position}:${target.fingerprint}`;
