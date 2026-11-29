import { Tag } from "../../../../components/Tag/Tag";
import type { InspectionEvent } from "../../../../types/api/inspection";
import { SourceText } from "../SourceText/SourceText";

export function FilteredList({ event }: { event: InspectionEvent }) {
  const chunk = event.filtered?.[0];
  if (event.source !== "run" || !chunk) return null;
  return (
    <details className="inspection-sources">
      <summary>查看得分最高的资料（{chunk.score.toFixed(2)} 分）</summary>
      <ol>
        <li>
          <div className="inspection-source-head">
            <span>
              《{chunk.title}》{chunk.version ? ` v${chunk.version}` : ""}
              {chunk.page_start ? ` · 第 ${chunk.page_start} 页` : ""}
              {chunk.heading ? ` · ${chunk.heading}` : ""}
            </span>
            <Tag
              size="sm"
              plain
              title="检索时相关度得分要达到这个值，资料才会交给模型回答（设置 → RAG 配置 → 相关度阈值）"
            >
              {chunk.score.toFixed(2)} 分，低于回答要求
              {typeof chunk.min_score === "number"
                ? `的 ${chunk.min_score.toFixed(2)} 分`
                : ""}
              ，没有交给模型
            </Tag>
          </div>
          <SourceText text={chunk.text} truncated={chunk.truncated} />
        </li>
      </ol>
    </details>
  );
}

// 把推理模型的 <think> 思考过程和正式回答分开。没有闭合的 </think> 说明回答被截断或模型只输出了思考，全部算作思考过程。
