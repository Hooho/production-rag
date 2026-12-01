import { useState } from "react";
import { replayInspectionEvent } from "../../../../dao/inspection";
import type { InspectionEvent } from "../../../../types/api/inspection";
import type { InspectionReplay } from "../../../../types/api/inspectionDetails";
import { formatTime } from "../../utils/formatTime";
import { ReplayResult } from "../ReplayResult/ReplayResult";
import { CitationDetail } from "../CitationDetail/CitationDetail";
import { CallSummary } from "../CallSummary/CallSummary";
import { SourceList } from "../SourceList/SourceList";
import { FilteredList } from "../FilteredList/FilteredList";
import { AnswerText } from "../AnswerText/AnswerText";
import { FEEDBACK_REASONS } from "../../utils/inspectionLabels";
import type { ShowToast } from "../../../../types/toast";

// 一条关联记录。右上角"重新提问"以提问人的身份完整再问一遍，结果显示在这条记录下面，和原来的回答对照。
export function EventItem({
  issueId,
  event,
  signals,
  replay,
  onReplayed,
  onToast,
}: {
  issueId: string;
  event: InspectionEvent;
  signals: Record<string, string>;
  replay?: InspectionReplay;
  onReplayed: (key: string, value: InspectionReplay) => void;
  onToast: ShowToast;
}) {
  const [replaying, setReplaying] = useState(false);
  async function runReplay() {
    setReplaying(true);
    try {
      const value = await replayInspectionEvent(
        issueId,
        event.source,
        event.source_id,
      );
      onReplayed(`${event.source}:${event.source_id}`, value);
      if (value.error)
        onToast("error", "重新提问时出错了，错误信息见这条记录下方");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setReplaying(false);
    }
  }
  return (
    <li className="inspection-event">
      <div className="inspection-event-head">
        <span>{formatTime(event.created)}</span>
        <span>{event.owner}</span>
        {event.signals.map((signal) => (
          <span key={signal} className="inspection-signal">
            {signals[signal] ?? signal}
          </span>
        ))}
        {event.returned !== undefined && event.returned !== null && (
          <span className="inspection-score">
            检索返回 {event.returned} 段资料
          </span>
        )}
        {event.top_score !== undefined && event.top_score !== null && (
          <span
            className="inspection-score"
            title="检索到的资料里，和问题最相关的那一段的得分，满分 1，越高说明资料越对题"
          >
            最相关资料得分 {event.top_score.toFixed(2)}（满分 1）
          </span>
        )}
        <button
          type="button"
          className="secondary-button inspection-replay-button"
          disabled={replaying}
          onClick={() => void runReplay()}
          title={`以 ${event.owner} 的身份，把这个问题完整再问一遍，看现在会怎么回答`}
        >
          {replaying ? "提问中…" : "重新提问"}
        </button>
      </div>
      {event.question && (
        <div className="inspection-event-question">
          <span className="inspection-event-label">问题：</span>
          {event.question}
        </div>
      )}
      {event.answer && (
        <AnswerText label="用户看到的回答：" text={event.answer} />
      )}
      {event.signals.includes("citation_failure") && (
        <CitationDetail event={event} />
      )}
      <SourceList event={event} />
      <FilteredList event={event} />
      <CallSummary event={event} />
      {event.missing && event.missing.length > 0 && (
        <div className="inspection-event-line">
          缺失：{event.missing.join("；")}
        </div>
      )}
      {event.feedback && event.feedback.rating === -1 && (
        <div className="inspection-event-line">
          差评
          {event.feedback.reason
            ? `：${FEEDBACK_REASONS[event.feedback.reason] ?? event.feedback.reason}`
            : ""}
          {event.feedback.comment && <>（{event.feedback.comment}）</>}
        </div>
      )}
      {event.error && (
        <div className="inspection-event-line">
          <code>{event.error}</code>
        </div>
      )}
      {replay && <ReplayResult replay={replay} event={event} />}
    </li>
  );
}

// 重新提问的结果：现在是回答了、拒答了还是出错，回答原文（可折叠）和用到的资料。
