import type { GraphSchema } from "./graphBuild";

export type GraphExperiment = {
  id: string;
  status: string;
  created: string;
  updated: string;
  data: {
    text: string;
    llm: { provider: string; model: string };
    prompt_version: number;
    system_prompt: string;
    schema: GraphSchema;
    reference: { version?: { id: string; number: number } };
    steps: {
      name: string;
      status: string;
      duration_ms?: number;
      error?: string;
      input: unknown;
      output: unknown;
    }[];
  };
};
