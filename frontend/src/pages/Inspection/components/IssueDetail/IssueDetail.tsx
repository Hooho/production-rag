import { useInspectionIssue } from "../../hooks/useInspectionIssue";
import type { InspectionIssueFull } from "../../../../dao/inspection";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { formatTime } from "../../utils/formatTime";
import { ChoicePicker } from "../ChoicePicker/ChoicePicker";
import { CLOSE_REASON_OPTIONS } from "../../utils/issueOptions";
import { FIX_TYPE_OPTIONS } from "../../utils/issueOptions";
import { IssueEvents } from "../IssueEvents/IssueEvents";
import { EvalSetPicker } from "../EvalSetPicker/EvalSetPicker";
import { SystemRecheck } from "../SystemRecheck/SystemRecheck";
import { DiagnosisDetail } from "../DiagnosisDetail/DiagnosisDetail";
import { ParseQuality } from "../ParseQuality/ParseQuality";
import { Explanation } from "../Explanation/Explanation";
import { Fact } from "../Fact/Fact";
import type { ShowToast } from "../../utils/types";

// 问题详情：按类型展示线索，下面是关联的原始问答和处理操作。
export function IssueDetail({
  issueId,
  signals,
  onChanged,
  onToast,
}: {
  issueId: string;
  signals: Record<string, string>;
  onChanged: (issue: InspectionIssueFull) => void;
  onToast: ShowToast;
}) {
  const {
    issue,
    setIssue,
    note,
    setNote,
    busy,
    verifying,
    verify,
    picking,
    setPicking,
    closeReason,
    setCloseReason,
    fixType,
    setFixType,
    save,
  } = useInspectionIssue({ issueId, onChanged, onToast });
  if (!issue)
    return (
      <div className="inspection-detail">
        <LoadingSkeleton label="正在加载问题详情">
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line-short" />
        </LoadingSkeleton>
      </div>
    );
  const detail = issue.detail;
  return (
    <div className="inspection-detail">
      {issue.status === "resolved" && detail.resolution && (
        <div className="inspection-notice is-green">{detail.resolution}</div>
      )}
      {issue.status === "open" && detail.verification && (
        <div className="inspection-notice is-red">
          {issue.fix_type_label && `上次处理：${issue.fix_type_label}。`}
          {detail.verification.message}（{formatTime(detail.verification.at)}）
        </div>
      )}
      <Explanation issue={issue} />
      {issue.status === "open" && detail.reopened && (
        <div className="inspection-notice is-red">
          {issue.fix_type_label &&
            !detail.verification &&
            `上次处理：${issue.fix_type_label}。`}
          标记为
          {detail.reopened.previous_status === "handled" ? "已处理" : "已解决"}
          之后又出现了 {detail.reopened.new_occurrences} 次，已重新打开（
          {formatTime(detail.reopened.at)}）。
        </div>
      )}

      {issue.kind === "knowledge_gap" && (
        <DiagnosisDetail
          diagnosis={detail.diagnosis}
          verifying={verifying}
          onVerify={() => void verify()}
        />
      )}
      {issue.kind === "system_error" && (
        <SystemRecheck
          recheck={detail.recheck}
          verifying={verifying}
          onVerify={() => void verify()}
        />
      )}
      {issue.kind === "parse_quality" && (
        <ParseQuality
          detail={detail}
          verifying={verifying}
          onVerify={() => void verify()}
        />
      )}
      {issue.kind === "knowledge_gap" &&
      (detail.missing?.length || detail.comments?.length) ? (
        <div className="inspection-facts">
          {detail.missing?.length ? (
            <Fact label="缺失内容">
              <ul>
                {detail.missing.map((item) => (
                  <li key={item.text}>
                    {item.text}
                    {item.count > 1 && (
                      <span className="inspection-count">×{item.count}</span>
                    )}
                  </li>
                ))}
              </ul>
            </Fact>
          ) : null}
          {detail.comments?.length ? (
            <Fact label="用户补充">
              {
                <ul>
                  {detail.comments.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              }
            </Fact>
          ) : null}
        </div>
      ) : null}

      {issue.kind === "suspect_content" && (
        <div className="inspection-facts">
          <Fact label="所在文档">
            {detail.document_title
              ? `《${detail.document_title}》`
              : "已不在当前版本中"}
          </Fact>
          {detail.preview && (
            <Fact label="分片原文">
              <blockquote>{detail.preview}</blockquote>
            </Fact>
          )}
          <Fact label="引用与差评">
            {detail.cited !== undefined
              ? `窗口内被引用 ${detail.cited} 次，差评 ${detail.signals?.negative_feedback ?? 0} 次（${Math.round((detail.negative_rate ?? 0) * 100)}%）`
              : `差评 ${detail.signals?.negative_feedback ?? 0} 次`}
          </Fact>
          {detail.comments?.length ? (
            <Fact label="用户补充">
              {
                <ul>
                  {detail.comments.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              }
            </Fact>
          ) : null}
        </div>
      )}

      {issue.kind === "system_error" && (
        <div className="inspection-facts">
          {detail.last_step && !detail.signals?.citation_failure && (
            <Fact label="出错位置">
              「{detail.last_step_label ?? detail.last_step}」之后的下一步
            </Fact>
          )}
          {!detail.signals?.citation_failure && (
            <Fact label="错误信息">
              <code>{detail.error ?? "—"}</code>
            </Fact>
          )}
        </div>
      )}

      <div className="inspection-actions">
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={2000}
          rows={2}
          placeholder="处理备注：补了哪份文档、改了什么配置（可选）"
        />
        <div className="inspection-action-buttons">
          <button
            type="button"
            className="secondary-button"
            disabled={busy || note === (issue.note ?? "")}
            onClick={() => void save()}
          >
            保存备注
          </button>
          {issue.kind !== "parse_quality" && (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => setPicking(picking === "eval" ? null : "eval")}
              title="把这个问题的提问加入巡检复测集，以后改动后用它检查还能不能答对"
            >
              加入巡检复测集
            </button>
          )}
          {issue.status !== "open" && (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void save("open")}
            >
              重新打开
            </button>
          )}
          {issue.status !== "ignored" && (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => {
                setCloseReason(issue.suggested_close_reason);
                setPicking(picking === "ignored" ? null : "ignored");
              }}
            >
              无需处理
            </button>
          )}
          {issue.status !== "handled" && issue.status !== "resolved" && (
            <button
              type="button"
              className="primary-button"
              disabled={busy}
              onClick={() => {
                setFixType(issue.suggested_fix_type);
                setPicking(picking === "handled" ? null : "handled");
              }}
            >
              标记已处理
            </button>
          )}
        </div>
        {picking === "ignored" && (
          <ChoicePicker
            title="为什么无需处理？"
            name="inspection-close-reason"
            options={CLOSE_REASON_OPTIONS}
            value={closeReason}
            suggested={issue.suggested_close_reason}
            onChange={setCloseReason}
            busy={busy}
            noteEmpty={!note.trim()}
            confirmLabel="确认无需处理"
            onCancel={() => setPicking(null)}
            onConfirm={() =>
              void save("ignored", { close_reason: closeReason })
            }
          />
        )}
        {picking === "eval" && (
          <EvalSetPicker
            issueId={issue.id}
            onToast={onToast}
            onDone={() => setPicking(null)}
          />
        )}
        {picking === "handled" && (
          <ChoicePicker
            title="做了什么修复？"
            name="inspection-fix-type"
            options={FIX_TYPE_OPTIONS}
            value={fixType}
            suggested={issue.suggested_fix_type}
            onChange={setFixType}
            busy={busy}
            noteEmpty={!note.trim()}
            confirmLabel="确认已处理"
            onCancel={() => setPicking(null)}
            onConfirm={() => void save("handled", { fix_type: fixType })}
          />
        )}
        <p className="inspection-hint">
          {issue.kind === "parse_quality"
            ? "标记已处理后，上传的新版本仍有问题会自动重新打开；标记无需处理的不会再提醒。"
            : "标记已处理后，如果又出现同类问答，下次巡检会自动重新打开；标记无需处理的问题不会再提醒。"}
        </p>
      </div>

      {issue.kind !== "parse_quality" && (
        <IssueEvents
          issue={issue}
          signals={signals}
          setIssue={setIssue}
          onToast={onToast}
        />
      )}
    </div>
  );
}
