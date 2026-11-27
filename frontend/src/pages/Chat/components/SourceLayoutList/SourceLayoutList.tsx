import { sourceLocation } from "../../../../utils/sourceLocation";
import type { AnswerSource } from "../../utils/answerContextTypes";

// 分片序号从 0 开始存，页面上从第 1 片开始数。
function piecePosition(position?: number | null) {
  return typeof position === "number" ? `第 ${position + 1} 片` : "未知分片";
}

// 父子分块：命中第几片、拼接了哪几片。只有一片时写明没有拼接。
function parentSummary(source: AnswerSource) {
  const parts = source.parts ?? [];
  const hit = piecePosition(source.position);
  if (parts.length <= 1) return `命中：${hit} · 未拼接（只用命中的这一片）`;
  return `命中：${hit} · 拼接：${parts.map((part) => (typeof part.position === "number" ? part.position + 1 : "?")).join("、")} 片（同一小节）`;
}

// 每段来源的组成：命中第几片、拼接了哪几片，每片列出上下文说明（全文在回答的来源里），命中的那片高亮。
// "组装模型上下文"的检索来源和"回答模型收到的资料"共用。
export function SourceLayoutList({ sources }: { sources: AnswerSource[] }) {
  return (
    <div className="answer-source-list">
      {sources.map((source) => (
        <article className="answer-source" key={source.id}>
          <div className="answer-source-head">
            <b>{source.id}</b>
            <strong>
              {source.title}
              <small className="source-location">
                {sourceLocation(
                  source.version,
                  source.page_start,
                  source.heading,
                )}
              </small>
            </strong>
            <span>{source.chars ?? 0} 字</span>
          </div>
          <small className="answer-source-parts">
            {parentSummary(source)}
            {source.injection ? " · 含注入内容，已清理" : ""}
          </small>
          {(source.parts?.length ?? 0) > 0 && (
            <ul className="answer-part-list">
              {source.parts!.map((part, index) => (
                <li
                  className={part.hit ? "is-hit" : ""}
                  key={part.chunk_id ?? index}
                >
                  {/* 默认只显示"第几片 · 命中/拼接 · 字数"一行，上下文说明点开再看，分片多时不会铺满整屏。 */}
                  <details>
                    <summary>
                      <em>
                        {piecePosition(part.position)} ·{" "}
                        {part.hit ? "命中" : "拼接"}
                        {typeof part.chars === "number"
                          ? ` · ${part.chars} 字`
                          : ""}
                      </em>
                      <span className="answer-part-toggle" aria-hidden="true" />
                    </summary>
                    <p>{part.context || "（这一片没有上下文说明）"}</p>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}
