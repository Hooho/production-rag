import { Tag } from "../../../../components/Tag/Tag";
import type { Tone } from "../../../../types/tags";
import type { InspectionReplay } from "../../../../types/api/inspectionDetails";
import type { InspectionEvent } from "../../../../types/api/inspection";
import { formatTime } from "../../utils/formatTime";
import { AnswerText } from "../AnswerText/AnswerText";

export function ReplayResult({
  replay,
  event,
}: {
  replay: InspectionReplay;
  event: InspectionEvent;
}) {
  const outcome: { label: string; tone: Tone } = replay.error
    ? { label: "出错", tone: "danger" }
    : replay.refused
      ? { label: "拒答", tone: "warning" }
      : replay.route && replay.route !== "knowledge"
        ? { label: "走了其他工具", tone: "warning" }
        : { label: "回答了", tone: "success" };
  const sources = replay.sources ?? [];
  return (
    <div className="inspection-replay">
      <div className="inspection-replay-head">
        <span className="inspection-explain-title">重新提问</span>
        <Tag dot tone={outcome.tone}>
          {outcome.label}
        </Tag>
        <span className="inspection-diagnosis-time">
          {replay.by}（{formatTime(replay.at)}）：以 {replay.owner}{" "}
          的身份完整再问一遍
        </span>
      </div>
      {event.question && replay.question !== event.question && (
        <div className="inspection-event-line">
          多轮追问，用补全后的问题提问：{replay.question}
        </div>
      )}
      {replay.error ? (
        <div className="inspection-event-line">
          <code>{replay.error}</code>
        </div>
      ) : (
        <>
          {replay.answer && (
            <AnswerText label="现在的回答：" text={replay.answer} />
          )}
          {replay.citation && !replay.citation.passed && (
            <div className="inspection-event-line">
              引用校验没通过，回答被拦截了。
            </div>
          )}
          {sources.length > 0 && (
            <div className="inspection-event-line">
              用到的资料：
              {sources
                .map(
                  (source) =>
                    `《${source.title}》${typeof source.score === "number" ? ` ${source.score.toFixed(2)} 分` : ""}`,
                )
                .join("、")}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// 加入评测集：选评测集（或新建）、勾选要加入的问法，期望结果和期望命中的文档按问题状态预填。
