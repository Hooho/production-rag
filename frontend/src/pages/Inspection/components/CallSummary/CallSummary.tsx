import type { InspectionEvent } from "../../../../types/api/inspection";

export function CallSummary({ event }: { event: InspectionEvent }) {
  const call = event.call;
  if (!call) return null;
  const rows: [string, string][] = [];
  for (const model of call.models) {
    const match = model.name.match(/^(.*)（([^（）]+)）$/);
    const name = match ? match[1] : model.name;
    const kind = match ? match[2] : "模型";
    rows.push([
      kind,
      model.steps.length ? `${name}（${model.steps.join("、")}）` : name,
    ]);
  }
  if (call.rerank_model && !rows.some(([kind]) => kind === "重排模型"))
    rows.push(["重排模型", call.rerank_model]);
  if (!rows.some(([kind]) => kind === "聊天大模型"))
    rows.push(["聊天大模型", "未调用"]);
  if (call.prompt_version) rows.push(["提示词", call.prompt_version]);
  const usage = call.token_usage;
  if (usage?.total)
    rows.push([
      "Token",
      `${usage.total.toLocaleString()}（输入 ${usage.input?.toLocaleString() ?? "—"} / 输出 ${usage.output?.toLocaleString() ?? "—"}）`,
    ]);
  if (typeof call.duration_ms === "number")
    rows.push(["总耗时", `${(call.duration_ms / 1000).toFixed(1)} 秒`]);
  return (
    <details className="inspection-sources inspection-call">
      <summary>配置信息</summary>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label + value}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

// 检索返回、交给模型的资料，默认折叠。回答被拦截时标出模型引用了哪几段，没被引用的一目了然。
