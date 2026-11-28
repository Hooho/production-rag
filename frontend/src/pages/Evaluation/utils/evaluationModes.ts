import type { EvalMode } from "../../../dao/evalAgentResults";
import type { EvalRunBrief } from "../../../dao/evalRuns";

export function runModes(run: EvalRunBrief): EvalMode[] {
  return run.config.modes && run.config.modes.length
    ? run.config.modes
    : ["fixed"];
}

export function modesLabel(run: EvalRunBrief) {
  const modes = runModes(run);
  if (modes.length === 2) return "固定流程 + Agent";
  return modes[0] === "agent" ? "Agent" : "固定流程";
}
