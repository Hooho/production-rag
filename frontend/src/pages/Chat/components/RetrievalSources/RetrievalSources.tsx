import { formatResultValue } from "../../utils/formatResultValue";

export function RetrievalSources({ items }: { items: unknown[] }) {
  if (items.length === 0) return <strong>未检索到来源</strong>;
  return (
    <div className="retrieval-source-list">
      {items.map((item, index) => {
        const source =
          typeof item === "object" && item !== null
            ? (item as Record<string, unknown>)
            : {};
        const id = source.id ?? `S${index + 1}`;
        const methods = Array.isArray(source.methods)
          ? source.methods
              .map(
                (method) =>
                  ({ dense: "向量", keyword: "关键词" })[String(method)] ??
                  String(method),
              )
              .join("、")
          : formatResultValue(source.methods);
        return (
          <div className="retrieval-source-row" key={String(id)}>
            <span>编号：{String(id)}</span>
            <span>分数：{formatResultValue(source.score)}</span>
            <span>命中方式：{methods}</span>
          </div>
        );
      })}
    </div>
  );
}
