import { Tag } from "../../../../components/Tag/Tag";
import type { InspectionDiagnosisChunk } from "../../../../types/api/inspectionDetails";
import { SourceText } from "../SourceText/SourceText";

export function DiagnosisChunks({
  chunks,
  owner,
  minScore,
}: {
  chunks?: InspectionDiagnosisChunk[];
  owner: string;
  minScore: number;
}) {
  // 没有 chunks 字段：这次诊断是在保存资料之前做的，不是没检索到资料，要提示重新检索，不能说"没找到"。
  if (chunks === undefined)
    return (
      <div className="inspection-event-line">
        这次诊断没有保存检索到的资料（在加入这项功能之前做的），点右上角「重新检索」后就能看到。
      </div>
    );
  if (chunks.length === 0)
    return (
      <div className="inspection-event-line">
        重新检索时没有召回任何候选资料：知识库里没有能和这个问题匹配上的内容，得分按
        0 计算。
      </div>
    );
  const chunk = chunks[0];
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
              tone={chunk.passed ? "success" : "neutral"}
              title="检索时相关度得分要达到这个值，资料才会交给模型回答（设置 → RAG 配置 → 相关度阈值）"
            >
              {chunk.score.toFixed(2)} 分，{chunk.passed ? "达到" : "低于"}
              回答要求的 {minScore.toFixed(2)} 分
            </Tag>
            <Tag size="sm" plain tone={chunk.visible ? "neutral" : "danger"}>
              {chunk.visible ? `${owner} 能看到` : `${owner} 看不到`}
            </Tag>
          </div>
          <SourceText text={chunk.text} truncated={chunk.truncated} />
        </li>
      </ol>
    </details>
  );
}

// 解析质量：文档信息、每项问题（默认收起原文例子）和「重新检查」按钮。
