import { MarkdownAnswer } from "../../../../components/MarkdownAnswer/MarkdownAnswer";
import { formatHistoryDate } from "../../../../utils/formatHistoryDate";
import { ContextDetail } from "../ContextDetail/ContextDetail";

export function MemoryHistory({ items }: { items: unknown[] }) {
  if (items.length === 0) return <strong>没有读取到历史问答</strong>;
  return (
    <div className="memory-history">
      {items.map((item, index) => {
        const memory =
          typeof item === "object" && item !== null
            ? (item as Record<string, unknown>)
            : {};
        const question = String(memory.question ?? "");
        const answer = String(memory.answer ?? "");
        const created =
          typeof memory.created === "string"
            ? formatHistoryDate(memory.created, true)
            : "";
        return (
          <article className="memory-entry" key={`${created}-${index}`}>
            <div className="memory-entry-row">
              <p className="memory-entry-question" title={question}>
                <span>问题：</span>
                {question || "无"}
              </p>
              <ContextDetail
                title="历史答案"
                label={`查看答案（${answer.length} 字）`}
              >
                <p className="ag-muted">问题：{question || "无"}</p>
                <MarkdownAnswer content={answer || "无"} />
              </ContextDetail>
            </div>
          </article>
        );
      })}
    </div>
  );
}
