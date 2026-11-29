import { useState } from "react";
import { Tag } from "../../../../components/Tag/Tag";
import type { Tone } from "../../../../types/tags";
import type { LongMemoryLog } from "../../../../types/api/longMemory";
import { formatTime } from "../../utils/memoryDisplay";
import { isPending } from "../../utils/longMemoryStatus";
import { LogChange } from "../LogChange/LogChange";

const LOG_STATUS: Record<
  LongMemoryLog["status"],
  { label: string; tone: Tone }
> = {
  pending: { label: "提取中", tone: "info" },
  changed: { label: "有变化", tone: "success" },
  none: { label: "没有新内容", tone: "neutral" },
  skipped: { label: "跳过", tone: "neutral" },
  failed: { label: "失败", tone: "danger" },
};

export function LongMemoryLogRow({
  log,
  onNavigate,
}: {
  log: LongMemoryLog;
  onNavigate: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const stale = log.status === "pending" && !isPending(log);
  const status = stale
    ? { label: "未完成", tone: "danger" as Tone }
    : LOG_STATUS[log.status];
  const changes = log.changes;
  const counts = changes
    ? [
        ["新增", changes.added.length],
        ["修改", changes.updated.length],
        ["删除", changes.deleted.length],
      ].filter(([, count]) => count)
    : [];
  const ignored = changes?.ignored ?? [];
  const summary =
    log.status === "changed"
      ? counts.map(([label, count]) => `${label} ${count} 条`).join("，")
      : log.status === "none"
        ? ignored.length
          ? `模型提出了 ${ignored.length} 条，都没通过校验`
          : "这一轮没有值得长期记住的个人信息"
        : stale
          ? "超过 2 分钟没有结果，可能服务重启后后台任务中断"
          : log.status === "pending"
            ? "后台正在提取…"
            : log.status === "failed"
              ? "提取失败，这次回答不受影响"
              : (log.reason ?? "");
  const expandable = Boolean(
    changes || (log.status === "failed" && log.reason),
  );
  return (
    <li className={open ? "is-open" : ""}>
      <div className="long-log-head">
        <Tag dot tone={status.tone}>
          {status.label}
        </Tag>
        <span className="long-log-question">{log.question || "—"}</span>
        <span className="long-meta">
          {formatTime(log.created)}
          {log.session_id && (
            <>
              {" "}
              ·{" "}
              <button
                type="button"
                className="link-text"
                onClick={() =>
                  onNavigate(
                    `/memory/${encodeURIComponent(log.session_id ?? "")}`,
                  )
                }
              >
                查看会话
              </button>
            </>
          )}
        </span>
      </div>
      <div className="long-log-summary">
        <span>{summary}</span>
        {expandable && (
          <button
            type="button"
            className="link-text"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
          >
            {open ? "收起" : "详情"}
          </button>
        )}
      </div>
      {open && (
        <div className="long-log-detail">
          {changes && (
            <>
              {changes.added.length > 0 && (
                <LogChange
                  label="新增"
                  className="is-add"
                  items={changes.added}
                />
              )}
              {changes.updated.length > 0 && (
                <LogChange
                  label="修改"
                  className="is-update"
                  items={changes.updated.map((item) =>
                    typeof item === "string"
                      ? item
                      : `${item.before} → ${item.after}`,
                  )}
                />
              )}
              {changes.deleted.length > 0 && (
                <LogChange
                  label="删除"
                  className="is-delete"
                  items={changes.deleted}
                />
              )}
              {ignored.length > 0 && (
                <LogChange
                  label="未采用"
                  className="is-ignored"
                  items={ignored.map(
                    (item) => `${item.content || "（空）"}（${item.reason}）`,
                  )}
                />
              )}
              {!counts.length && !ignored.length && (
                <p className="long-log-line">
                  模型判断这一轮没有需要新增、修改或删除的记忆。
                </p>
              )}
            </>
          )}
          {log.status === "failed" && log.reason && (
            <p className="long-log-line">错误：{log.reason}</p>
          )}
          <p className="long-log-meta">
            {[
              log.model && `模型 ${log.model}`,
              log.duration_ms !== undefined &&
                `耗时 ${(log.duration_ms / 1000).toFixed(1)} 秒`,
              log.total !== undefined && `提取后共 ${log.total} 条`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      )}
    </li>
  );
}
