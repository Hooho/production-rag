import type { ReactNode } from "react";
import { ContextRelationList } from "../../../../components/ContextRelations/ContextRelations";
import type { AnswerContext } from "../../utils/answerContextTypes";
import { ContextDetail } from "../ContextDetail/ContextDetail";
import { SourceLayoutList } from "../SourceLayoutList/SourceLayoutList";

// 回答模型收到的资料：和发给模型的顺序一致——缺失提示、检索来源、用户画像。
// 每段来源写明命中的子块和拼成父块的分片，每片只列上下文说明（全文在回答的来源里），命中的那片高亮。
export function AnswerSources({ context }: { context: AnswerContext }) {
  const sources = context.sources ?? [];
  const relations = context.relations ?? [];
  const profile = context.profile ?? [];
  const note = context.note ?? "";
  const total = sources.reduce((sum, source) => sum + (source.chars ?? 0), 0);
  const parts = [`${sources.length} 段资料（共 ${total} 字）`];
  if (relations.length > 0) parts.push(`${relations.length} 条图谱关系`);
  if (note) parts.push("缺失提示");
  if (profile.length > 0) parts.push("用户画像");
  const expanded = sources.filter(
    (source) => (source.parts?.length ?? 0) > 1,
  ).length;
  const help = note
    ? "资料只能回答一部分，已提示模型只回答有依据的部分"
    : expanded > 0
      ? `${expanded} 段由命中的分片和同一小节的相邻分片拼成`
      : "每段都是命中的分片本身，没有拼接";
  const sections: Array<[string, ReactNode]> = [];
  if (note) sections.push(["缺失提示", <p>{note}</p>]);
  sections.push([
    `检索资料（${sources.length} 段）`,
    <SourceLayoutList sources={sources} />,
  ]);
  if (relations.length > 0)
    sections.push([
      `图谱关系（${relations.length} 条）`,
      <ContextRelationList relations={relations} cited={context.cited ?? []} />,
    ]);
  if (profile.length > 0)
    sections.push([
      `用户画像（长期记忆 ${profile.length} 条）`,
      <ul className="answer-profile">
        {profile.map((item, index) => (
          <li key={index}>
            [{item.category ?? "其他"}] {item.content}
          </li>
        ))}
      </ul>,
    ]);
  return (
    <div className="answer-history">
      <strong>{parts.join(" + ")}</strong>
      <small className="result-help">{help}</small>
      <ContextDetail title="回答模型收到的资料">
        <ol className="intent-trace answer-history-list">
          {sections.map(([title, body], index) => (
            <li key={title}>
              <span className="intent-trace-mark">
                <b>{index + 1}</b>
              </span>
              <div>
                <strong>{title}</strong>
                {body}
              </div>
            </li>
          ))}
        </ol>
      </ContextDetail>
    </div>
  );
}
