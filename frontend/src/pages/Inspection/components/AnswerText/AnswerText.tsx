import { SourceText } from "../SourceText/SourceText";

function splitThink(text: string) {
  const match = text.match(/<think>([\s\S]*?)(<\/think>|$)/);
  if (!match) return { think: "", answer: text.trim() };
  return { think: match[1].trim(), answer: text.replace(match[0], "").trim() };
}

// 回答：正式回答默认显示 3 行，可展开全文；思考过程单独折叠，默认收起。
export function AnswerText({ label, text }: { label: string; text: string }) {
  const { think, answer } = splitThink(text);
  return (
    <div className="inspection-event-answer">
      <span className="inspection-event-label">{label}</span>
      {answer ? (
        <SourceText text={answer} />
      ) : (
        <div className="inspection-event-line">
          模型只输出了思考过程，没有给出正式回答。
        </div>
      )}
      {think && (
        <details className="inspection-sources inspection-think">
          <summary>模型思考过程</summary>
          <div className="inspection-think-text">{think}</div>
        </details>
      )}
    </div>
  );
}

// 长文本默认只显示 3 行，不出现滚动条；超过 3 行才显示"展开全文"。
// 传入 open / onToggle 时由外部控制（资料列表用它做手风琴），不传时自己管理展开状态。
