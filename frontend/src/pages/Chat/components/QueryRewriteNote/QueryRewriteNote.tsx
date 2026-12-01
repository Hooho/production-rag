// 展示字段的含义和用途，让阶段结果不需要依赖开发者经验解读。
// value 用于按实际值补充说明：摘要字数为 0 时说明原因，以前只显示一个 0，看起来像摘要丢了。
export function QueryRewriteNote({
  field,
  result,
}: {
  field: string;
  result: Record<string, unknown>;
}) {
  if (field === "standalone_query") {
    const same =
      String(result.standalone_query ?? "").trim() ===
      String(result.input_question ?? "").trim();
    return (
      <small className="result-help">
        {same
          ? "与原问题相同，问题本身完整，不需要补全"
          : "补全了上文中的代词或省略，不看上下文也能懂；用于重排和判断资料是否充分"}
      </small>
    );
  }
  if (field === "queries")
    return (
      <small className="result-help">
        从不同角度检索：每个检索词分别做向量 + 关键词检索，结果合并
      </small>
    );
  return null;
}
