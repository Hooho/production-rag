import { StackTag } from "../StackTag/StackTag";

const VERDICT_LABELS: Record<string, string> = {
  sufficient: "资料充分",
  partial: "资料只能回答一部分",
  insufficient: "资料不足",
};

// 充分性判断的最终处理：拒答、部分回答还是照常回答。
export function sufficiencyConclusion(result: Record<string, unknown>) {
  if (result.refused) return "资料不足，拒答";
  if (result.verdict === "partial") return "资料只能回答一部分，照常回答";
  return "资料充分，照常回答";
}

// 充分性判断过程：每一轮写明结论、缺少什么、模型建议的补充检索词，以及是否真的补充检索了、为什么。
// 第 1 轮之后补充检索了才会有第 2 轮（补充检索后的再次判断）。
export function SufficiencyTrace({
  result,
}: {
  result: Record<string, unknown>;
}) {
  const judgements = Array.isArray(result.judgements)
    ? (result.judgements as Array<Record<string, unknown>>)
    : [];
  const model = String(result.model_called ?? "").split("（")[0];
  return (
    <ol className="intent-trace">
      {judgements.map((judgement, index) => {
        const verdict = String(judgement.verdict ?? "");
        const missing = String(judgement.missing ?? "");
        const rewrite = String(judgement.rewrite_query ?? "");
        // retry_used 是后来加的字段：旧记录没有它，补充检索后有第 2 轮判断就视为采用了补充检索的结果。
        const retryUsed = result.retry_used ?? judgements.length > 1;
        const accepted = retryUsed ? judgements.length - 1 : 0;
        let action = "";
        if (index === 0 && result.retried) {
          action = `→ 补充检索：${String(result.retry_query ?? rewrite)}`;
          if (judgements.length === 1)
            action += "（没有检索到内容，沿用原来的来源）";
        } else if (index === 0 && verdict !== "sufficient")
          action = "→ 没有可用的补充检索词，未补充检索";
        else if (index > 0 && !retryUsed)
          action = "→ 补充后没有变好，沿用第 1 轮的来源和结论";
        const title =
          index === 0 ? "第 1 轮判断" : `第 ${index + 1} 轮判断（补充检索后）`;
        return (
          <li key={index} className={index === accepted ? "is-accepted" : ""}>
            <span className="intent-trace-mark">
              <b>{index + 1}</b>
            </span>
            <div>
              <strong>{title}</strong>
              {model && (
                <>
                  {" "}
                  <StackTag kind="model" variant="llm">
                    {model}
                  </StackTag>
                </>
              )}
              ：{VERDICT_LABELS[verdict] ?? verdict}
              {missing && <small>缺少：{missing}</small>}
              {rewrite && <small>建议补充检索：{rewrite}</small>}
              {Boolean(judgement.error) && (
                <small>{String(judgement.error)}</small>
              )}
              {action && <small>{action}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
