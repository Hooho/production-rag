import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  root: new URL("../", import.meta.url).pathname,
  server: { middlewareMode: true, ws: false },
});
try {
  const { readRoute } = await server.ssrLoadModule(
    "/src/app/routing/readRoute.ts",
  );
  for (const url of ["/eval", "/eval/runs", "/eval/runs/"]) {
    assert.equal(readRoute(url).section, "history");
    assert.equal(readRoute(url).runId, undefined);
  }
  assert.equal(readRoute("/eval/runs/run-123").runId, "run-123");
  assert.equal(readRoute("/eval/runs/run%20one/").runId, "run one");
  assert.equal(readRoute("/eval/special/suite-1").suiteId, "suite-1");
  assert.equal(readRoute("/eval/regression/set-1").setId, "set-1");

  const { default: Evaluation } = await server.ssrLoadModule(
    "/src/pages/Evaluation/Evaluation.tsx",
  );
  const props = {
    section: "history",
    onNavigate() {},
    onToast() {},
    Diagnostics: () => null,
  };
  const list = renderToStaticMarkup(React.createElement(Evaluation, props));
  const detail = renderToStaticMarkup(
    React.createElement(Evaluation, { ...props, runId: "run-123" }),
  );
  assert.ok(list.includes('aria-label="正在加载评测配置"'));
  assert.ok(!detail.includes('aria-label="正在加载评测配置"'));
  assert.ok(detail.includes("返回历次记录"));
  console.log("Evaluation route and layout checks passed.");
} finally {
  await server.close();
}
