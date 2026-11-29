import { JsonView } from "../../../../components/JsonView/JsonView";
import "../../../../styles/agent-trace/index.css";

export function RawArguments({ value }: { value: Record<string, unknown> }) {
  let formatted = value;
  let parsed = false;
  if (typeof value.query_explanation === "string") {
    try {
      const explanation: unknown = JSON.parse(value.query_explanation);
      if (explanation && typeof explanation === "object") {
        formatted = { ...value, query_explanation: explanation };
        parsed = true;
      }
    } catch {
      // 非法 JSON 保留原始字符串，不能为了展示修改模型返回的内容。
    }
  }
  return (
    <details className="ag-call-query">
      <summary>查看模型返回的原始参数</summary>
      {parsed && (
        <small>query_explanation 为字符串，以下为字符串解析视图</small>
      )}
      <JsonView value={formatted} wrap />
    </details>
  );
}
