import type { EvalMode } from "../../../../types/api/evalAgentResults";
import type { EvalParams } from "../../../../types/api/evalRunConfig";

export type Method = "dense" | "keyword" | "graph";
export type Config = {
  label: string;
  kind: "retrieval" | "generation";
  mode: EvalMode;
  methods: Method[];
  params: EvalParams;
};
export const empty = (index: number): Config => ({
  label: `配置 ${"ABCD"[index]}`,
  kind: "retrieval",
  mode: "fixed",
  methods: ["dense", "keyword"],
  params: {},
});
