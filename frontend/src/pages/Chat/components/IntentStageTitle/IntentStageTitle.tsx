import { StackTag } from "../StackTag/StackTag";

// 意图识别过程：按顺序列出规则、本地小模型、大模型、规则兜底每一环的结果，标明采纳还是交给下一环。
// 以前只能从"发送给 AI 的记忆"里猜调用了哪些模型，看不出先后、结果和为什么还要调用大模型。
// 识别过程每一环的名称：小模型、大模型显示成模型标签，规则显示成规则标签。
export function IntentStageTitle({
  stage,
  title,
}: {
  stage: string;
  title: string;
}) {
  if (stage === "small_model")
    return (
      <>
        <strong>本地小模型</strong>{" "}
        <StackTag kind="model" variant="small">
          {title.replace(/^本地小模型\s*/, "") || "本地小模型"}
        </StackTag>
      </>
    );
  if (stage === "llm")
    return (
      <>
        <strong>大模型</strong>{" "}
        <StackTag kind="model" variant="llm">
          {title.replace(/^大模型\s*/, "") || "大模型"}
        </StackTag>
      </>
    );
  if (stage === "rule" || stage === "fallback")
    return <StackTag kind="algo">{title}</StackTag>;
  return <strong>{title}</strong>;
}
