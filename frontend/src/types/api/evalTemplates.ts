import type { EvalMode } from "./evalAgentResults";
import type { EvalLaunchBody } from "./evalRunConfig";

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
