import type { EvalAgentCall } from "../../../../types/api/evalAgentResults";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { Tag } from "../../../../components/Tag/Tag";
import { chunkLabel } from "../../utils/chunkLabel";

export function QueryExplanation({
  call,
  question,
}: {
  call: EvalAgentCall;
  question: EvalQuestion;
}) {
  const raw = call.arguments.query_explanation;
  const outer =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const nested = outer.query_explanation;
  const inner =
    nested && typeof nested === "object" && !Array.isArray(nested)
      ? (nested as Record<string, unknown>)
      : {};
  // 校验失败的调用也展示模型已返回的字段；嵌套错误仅在展示时展开，不改变执行参数。
  const fields = { ...inner, ...outer, ...call.query_explanation };
  const strings = (value: unknown): string[] =>
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  const explanation = {
    purpose: typeof fields.purpose === "string" ? fields.purpose : "",
    basis: strings(fields.basis),
    references: Array.isArray(fields.references) ? fields.references : [],
    assumptions: strings(fields.assumptions),
  };
  const labels: Record<string, string> = {
    user_question: "用户问题",
    previous_results: "此前返回资料",
    hypothesis: "待验证假设",
  };
  return (
    <div className="ag-query-explanation">
      <div className="ag-query-explanation-head">
        <strong>查询说明</strong>
        <small>模型自述，引用与依据尚未核验</small>
      </div>
      <dl>
        <dt>查询目的</dt>
        <dd>{explanation.purpose || "大模型没有返回查询目的"}</dd>
        <dt>查询依据</dt>
        <dd className="ag-call-param-values">
          {explanation.basis.length === 0 && (
            <span className="ag-muted">大模型没有返回有效的查询依据</span>
          )}
          {explanation.basis.map((basis) => (
            <Tag
              key={basis}
              size="sm"
              tone={basis === "hypothesis" ? "warning" : "info"}
              plain
            >
              {labels[basis] ?? basis}
            </Tag>
          ))}
        </dd>
        {explanation.references.length === 0 && (
          <>
            <dt>参考资料</dt>
            <dd className="ag-muted">大模型没有返回引用依据</dd>
          </>
        )}
        {explanation.references.length > 0 && (
          <>
            <dt>参考资料</dt>
            <dd>
              {explanation.references.map((value: unknown, index: number) => {
                const reference =
                  value && typeof value === "object"
                    ? (value as Record<string, unknown>)
                    : {};
                if (
                  typeof reference.quote !== "string" ||
                  typeof reference.source_id !== "string"
                ) {
                  return (
                    <div className="ag-query-reference" key={index}>
                      <p>{JSON.stringify(value)}</p>
                      <small>
                        大模型返回的引用格式不完整，缺少资料编号或引用原文
                      </small>
                    </div>
                  );
                }
                const previous = question.agent?.calls.find(
                  (item) =>
                    item.round != null &&
                    call.round != null &&
                    item.round < call.round &&
                    item.results?.some(
                      (source) => source.evidence_id === reference.source_id,
                    ),
                );
                const source = previous?.results?.find(
                  (item) => item.evidence_id === reference.source_id,
                );
                return (
                  <div className="ag-query-reference" key={index}>
                    <small>
                      {source
                        ? `第 ${previous?.round} 轮返回 · ${chunkLabel(source.position, source.chunk_id)} · ${source.title ?? "来源资料"}`
                        : `${reference.source_id} · 未定位到此前轮次的引用资料`}
                    </small>
                    <p>“{reference.quote}”</p>
                  </div>
                );
              })}
            </dd>
          </>
        )}
        {explanation.assumptions.length > 0 && (
          <>
            <dt>待验证假设</dt>
            <dd>
              <ul>
                {explanation.assumptions.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
      {nested != null && (
        <p className="ag-muted">
          大模型没有按约定组织查询说明：出现重复嵌套，以上列出已返回字段。
        </p>
      )}
    </div>
  );
}
