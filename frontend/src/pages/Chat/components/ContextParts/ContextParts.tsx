import type { ContextRelation } from "../../../../types/api/retrievalTypes";
import { ContextRelationList } from "../../../../components/ContextRelations/ContextRelations";
import type { AnswerSource } from "../../types/answerContext";
import { ContextDetail } from "../ContextDetail/ContextDetail";
import { SourceLayoutList } from "../SourceLayoutList/SourceLayoutList";

// 组装模型上下文的三块内容，按发给模型的顺序排列：滚动摘要 → 最近问答原文 → 检索来源。
export function ContextParts({ result }: { result: Record<string, unknown> }) {
  const summary = Number(result.summary_characters ?? 0);
  const turns = Number(result.recent_turns ?? 0);
  const sources = Number(result.source_count ?? 0);
  const sourceCharacters = Number(result.source_characters ?? 0);
  const parts: Array<[string, string]> = [
    [
      "滚动摘要",
      summary > 0
        ? `${summary} 字，较早的对话压缩而成`
        : "还没有摘要，对话未超过上限",
    ],
    // recent_characters 是后来加的，旧记录没有时不写字数。
    [
      "最近问答",
      turns > 0
        ? `${turns} 轮原文（${turns * 2} 条消息）${typeof result.recent_characters === "number" ? `，共 ${result.recent_characters} 字` : ""}`
        : "没有之前的对话",
    ],
    [
      "检索来源",
      sources > 0
        ? `${sources} 条，共 ${sourceCharacters} 字`
        : "没有来源，回答阶段直接拒答",
    ],
  ];
  // 图谱关系拼在检索来源后面；旧记录没有 relation_count 时不显示这一项。
  const relationCount = Number(result.relation_count ?? 0);
  const relations = Array.isArray(result.relations)
    ? (result.relations as ContextRelation[])
    : [];
  if (Object.hasOwn(result, "relation_count"))
    parts.push([
      "图谱关系",
      relationCount > 0
        ? `${relationCount} 条，共 ${Number(result.relation_characters ?? 0)} 字`
        : `未使用（${String(result.relation_reason ?? "没有放图谱关系")}）`,
    ]);
  // 检索来源可以展开看每段由哪几片拼成；旧记录没有 source_layout 时只显示条数和字数。
  const layout = Array.isArray(result.source_layout)
    ? (result.source_layout as AnswerSource[])
    : [];
  return (
    <ol className="intent-trace">
      {parts.map(([title, text], index) => (
        <li key={title}>
          <span className="intent-trace-mark">
            <b>{index + 1}</b>
          </span>
          <div>
            <strong>{title}</strong>：{text}
            {title === "检索来源" && layout.length > 0 && (
              <ContextDetail
                title="检索来源分片组成"
                label="查看每段由哪几片组成"
              >
                <SourceLayoutList sources={layout} />
              </ContextDetail>
            )}
            {title === "图谱关系" && relations.length > 0 && (
              <ContextDetail title="放进上下文的图谱关系" label="查看每条关系">
                <ContextRelationList relations={relations} />
              </ContextDetail>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
