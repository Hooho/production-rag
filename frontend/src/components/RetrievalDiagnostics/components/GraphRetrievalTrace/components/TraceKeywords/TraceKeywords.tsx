import type { GraphRetrievalTrace as GraphTrace } from "../../../../../../types/api/graphRetrievalTypes";
import Table from "../../../../../Table/Table";

const SOURCE_LABELS: Record<string, string> = {
  agent: "调用方提供",
  model: "模型提取（graph_keywords）",
  fallback: "没有提取",
};

function ms(value: number | null | undefined) {
  if (value === null || value === undefined) return "";
  return value >= 1000 ? `${(value / 1000).toFixed(1)}s` : `${value}ms`;
}

export function TraceKeywords({
  graph,
  onOpenPrompt,
}: {
  graph: GraphTrace;
  onOpenPrompt: () => void;
}) {
  const words = graph.keywords;
  return (
    <section className="grt-step">
      <h5>
        ① 提关键词
        <small>
          来源：{SOURCE_LABELS[words?.source ?? "model"]}
          {words?.source === "model" && words.duration_ms !== undefined
            ? ` · ${ms(words.duration_ms)}`
            : ""}
          {words?.input_tokens
            ? ` · ${(words.input_tokens ?? 0) + (words.output_tokens ?? 0)} token`
            : ""}
          {words?.prompt_tag ? ` · ${words.prompt_tag}` : ""}
        </small>
      </h5>
      {words?.question && words.source === "model" && (
        <p className="grt-question">
          根据问题「{words.question}」提取关键词
          {words.question_source ? ` · ${words.question_source}` : ""}
        </p>
      )}
      {words?.question && words.source !== "model" && (
        <p className="grt-question">
          这次检索用的问题「{words.question}」
          {words.question_source ? ` · ${words.question_source}` : ""}
        </p>
      )}
      {words?.reason && <p className="grt-note">{words.reason}</p>}
      <Table className="diag-table grt-table">
        <thead>
          <tr>
            <th>类型</th>
            <th>关键词</th>
            <th>用途</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>具体</td>
            <td>{words?.entities.join("、") || "—"}</td>
            <td>找实体（名字向量）</td>
          </tr>
          {!graph.pipeline && (
            <tr>
              <td>概括</td>
              <td>{words?.themes.join("、") || "—"}</td>
              <td>找关系（关系向量）</td>
            </tr>
          )}
        </tbody>
      </Table>
      {words?.prompt && (
        <button type="button" className="link-button" onClick={onOpenPrompt}>
          发给模型的提示词和原始输出
        </button>
      )}
    </section>
  );
}
