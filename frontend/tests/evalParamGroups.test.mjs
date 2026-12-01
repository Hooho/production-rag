import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

test("evaluation submissions keep common and selected mode parameters", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
  });
  try {
    const { visibleParams } = await server.ssrLoadModule(
      "/src/pages/Evaluation/utils/evaluationParams.ts",
    );
    const options = {
      settings: ["common", "fixed", "agent"].map((key) => ({ key, eval: key })),
      prompts: ["fixed", "agent"].map((id) => ({ id, eval: id })),
    };
    const params = {
      settings: { common: 1, fixed: 2, agent: 3, unknown: 4 },
      prompts: { fixed: 1, agent: 2, unknown: 3 },
      llm: { model: "answer" },
      judge: { model: "judge" },
    };
    assert.deepEqual(
      visibleParams(params, options, ["common", "fixed"], false),
      {
        settings: { common: 1, fixed: 2 },
        prompts: { fixed: 1 },
        llm: params.llm,
      },
    );
    assert.deepEqual(
      visibleParams(params, options, ["common", "agent"], true),
      {
        settings: { common: 1, agent: 3 },
        prompts: { agent: 2 },
        llm: params.llm,
        judge: params.judge,
      },
    );
    assert.deepEqual(visibleParams(params, null, ["common"], false), {});
  } finally {
    await server.close();
  }
});
