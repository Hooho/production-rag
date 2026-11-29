import { useState } from "react";
import { Tag } from "../../../../components/Tag/Tag";
import type { InspectionEvent } from "../../../../types/api/inspection";
import { SourceText } from "../SourceText/SourceText";

export function SourceList({ event }: { event: InspectionEvent }) {
  // 资料之间是手风琴：同一时间只展开一段全文，其余只显示前 3 行。
  const [openId, setOpenId] = useState<string | null>(null);
  const sources = event.sources ?? [];
  if (event.source !== "run") return null;
  if (sources.length === 0) {
    return event.returned ? (
      <div className="inspection-event-line">这条记录没有保存资料原文。</div>
    ) : null;
  }
  const cited = new Set(event.citation?.cited ?? []);
  return (
    <details className="inspection-sources">
      <summary>查看检索返回的 {sources.length} 段资料</summary>
      <ol>
        {sources.map((source) => (
          <li key={source.id}>
            <div className="inspection-source-head">
              <strong>{source.id}</strong>
              <span>
                《{source.title}》{source.version ? ` v${source.version}` : ""}
                {source.page_start ? ` · 第 ${source.page_start} 页` : ""}
                {source.heading ? ` · ${source.heading}` : ""}
              </span>
              {typeof source.score === "number" && (
                <span
                  className="inspection-score"
                  title="这段资料和问题的相关度得分，满分 1"
                >
                  得分 {source.score.toFixed(2)}
                </span>
              )}
              {event.citation && (
                <Tag
                  size="sm"
                  plain
                  tone={cited.has(source.id) ? "success" : "neutral"}
                >
                  {cited.has(source.id) ? "模型引用了" : "模型没有引用"}
                </Tag>
              )}
            </div>
            <SourceText
              text={source.text}
              truncated={source.truncated}
              open={openId === source.id}
              onToggle={() =>
                setOpenId(openId === source.id ? null : source.id)
              }
            />
          </li>
        ))}
      </ol>
    </details>
  );
}

// 被相关度阈值挡掉、没交给模型的资料里得分最高的一段，样式和问题上方诊断的「查看得分最高的资料」一致。
// 「检索返回 0 段资料、最相关资料得分 0.73」时，这里就是那 0.73 分的一段。
