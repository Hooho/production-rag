import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { AgentError } from "../AgentError/AgentError";

const VERDICT_LABELS: Record<string, string> = {
  sufficient: "够了",
  partial: "只够一部分",
  insufficient: "不够",
};

// 充分性判断：每次判断的结论和缺什么。补充检索后会再判断一次，按发生的顺序放：
// part="first" 放在第一次检索后面（没有补充检索时放全部），part="rest" 放在补充检索后面。
export function SufficiencySteps({
  question,
  part,
}: {
  question: EvalQuestion;
  part: "first" | "rest";
}) {
  const sufficiency = question.sufficiency!;
  if (part === "rest" && !sufficiency.checked) return null;
  if (!sufficiency.checked)
    return (
      <div className="ag-flow-step">
        <span className="ag-tool">充分性判断</span>
        <span className="ag-muted">
          {question.returned === 0
            ? "第一次检索没有来源，不用判断"
            : "没做（要真实大模型并打开充分性判断）"}
        </span>
      </div>
    );
  const judgements = sufficiency.judgements?.length
    ? sufficiency.judgements
    : [
        {
          verdict: sufficiency.verdict ?? "",
          missing:
            typeof sufficiency.missing === "string" ? sufficiency.missing : "",
          rewrite_query: sufficiency.retry_query ?? "",
        },
      ];
  const start = part === "rest" ? 1 : 0;
  const end = part === "first" && question.retry ? 1 : judgements.length;
  return (
    <>
      {judgements
        .slice(start, end)
        .map((judgement, offset) => ({ judgement, index: start + offset }))
        .map(({ judgement, index }) => (
          <div
            key={index}
            className={`ag-flow-step is-judge is-${judgement.verdict}`}
          >
            <span className="ag-tool">
              {judgements.length > 1 ? `第 ${index + 1} 次判断` : "充分性判断"}
            </span>
            <strong>
              {VERDICT_LABELS[judgement.verdict] ?? judgement.verdict}
            </strong>
            {judgement.missing && <span>缺：{judgement.missing}</span>}
            {judgement.error && (
              <AgentError title="判断出错" message={judgement.error} />
            )}
            {index === 0 &&
              judgement.rewrite_query &&
              judgement.verdict !== "sufficient" && (
                <span>
                  补充检索词 <code>{judgement.rewrite_query}</code>
                </span>
              )}
          </div>
        ))}
    </>
  );
}
