import type { InspectionEvent } from "../../../../types/api/inspection";
import { AnswerText } from "../AnswerText/AnswerText";

// 回答被拦截的具体原因：没有引用，还是引用了不存在的编号；有模型原话时一并显示。
export function CitationDetail({ event }: { event: InspectionEvent }) {
  const citation = event.citation;
  if (!citation) {
    const count = event.returned ? `${event.returned} 段` : "";
    return (
      <div className="inspection-citation">
        <div>
          <span className="inspection-event-label">拦截原因：</span>检索返回了{" "}
          {count}资料，但模型的回答没有引用它们，或者引用了不存在的编号。
        </div>
      </div>
    );
  }
  const ids = citation.source_ids.join("、");
  const reason =
    citation.reason === "unknown_source"
      ? `检索只返回了 ${citation.source_ids.length} 段资料（${ids}），模型却引用了不存在的 ${citation.unknown.join("、")}，属于虚构来源。`
      : `检索返回了 ${citation.source_ids.length} 段资料（${ids}），但模型的回答没有引用其中任何一段。`;
  return (
    <div className="inspection-citation">
      <div>
        <span className="inspection-event-label">拦截原因：</span>
        {reason}
      </div>
      {citation.raw_answer && (
        <div className="inspection-citation-raw">
          <AnswerText
            label="模型原话（被拦截，用户没有看到）："
            text={citation.raw_answer}
          />
        </div>
      )}
    </div>
  );
}

// 配置信息：这次回答用了哪些模型、哪版提示词、多少 Token、多长时间，默认折叠。
// 模型名记录成"名称（类型）"，这里拆成"类型：名称（用在哪几步）"逐行显示，比挤在一行里好读。
