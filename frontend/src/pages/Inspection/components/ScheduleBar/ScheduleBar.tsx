import { useEffect, useState } from "react";
import {
  getInspectionSchedule,
  saveInspectionSchedule,
} from "../../../../dao/inspectionSchedule";
import type {
  InspectionSchedule,
  InspectionScheduleView,
} from "../../../../types/api/inspectionSchedule";
import { formatTime } from "../../utils/formatTime";
import type { ShowToast } from "../../../../types/toast";

// 下次执行时间按巡检设置的时区显示，和"每天 08:00（时区）"对得上；浏览器在别的时区时不会显示成另一个钟点。
function formatZoned(value: string, timeZone: string) {
  const date = new Date(value);
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(date)
        .map((part) => [part.type, part.value]),
    );
    return `${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
  } catch {
    return formatTime(value);
  }
}

function describeSchedule(schedule: InspectionSchedule, timezone: string) {
  const frequency =
    schedule.mode === "daily"
      ? `每天 ${schedule.time}（${timezone}）`
      : `每隔 ${schedule.interval_hours} 小时`;
  return `${frequency} · 扫描最近 ${schedule.days} 天的问答`;
}

// 定时巡检：显示当前设置和下次执行时间，点"设置"展开表单。由 worker 按设置执行，保存后立即生效。
export function ScheduleBar({
  running,
  onToast,
}: {
  running: boolean;
  onToast: ShowToast;
}) {
  const [view, setView] = useState<InspectionScheduleView | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<InspectionSchedule | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      setView(await getInspectionSchedule());
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  // 巡检结束后刷新一次，"下次执行"会跟着更新。
  useEffect(() => {
    if (!running) void load();
  }, [running]);

  function startEdit() {
    if (!view) return;
    setDraft({ ...view.schedule });
    setEditing(true);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      const { enabled, mode, time, interval_hours, days } = draft;
      setView(
        await saveInspectionSchedule({
          enabled,
          mode,
          time,
          interval_hours: Number(interval_hours),
          days: Number(days),
        }),
      );
      setEditing(false);
      onToast("success", enabled ? "定时巡检已保存" : "已关闭定时巡检");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!view) return null;
  const schedule = view.schedule;
  const update = (patch: Partial<InspectionSchedule>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));
  return (
    <section className="inspection-schedule">
      <div className="inspection-schedule-bar">
        <span className="inspection-schedule-title">定时巡检</span>
        {schedule.enabled ? (
          <span>
            {describeSchedule(schedule, view.timezone)}
            {view.next_run && (
              <> · 下次 {formatZoned(view.next_run, view.timezone)}</>
            )}
          </span>
        ) : (
          <span className="inspection-schedule-off">
            未开启，只能手动点"立即巡检"
          </span>
        )}
        {!editing && (
          <button
            type="button"
            className="secondary-button"
            onClick={startEdit}
          >
            设置
          </button>
        )}
      </div>
      {editing && draft && (
        <div className="inspection-schedule-form">
          <div className="inspection-schedule-row">
            <label>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(event) => update({ enabled: event.target.checked })}
              />
              开启定时巡检
            </label>
          </div>
          <div className="inspection-schedule-row">
            <span className="inspection-schedule-label">频率</span>
            <label>
              <input
                type="radio"
                name="inspection-mode"
                checked={draft.mode === "daily"}
                onChange={() => update({ mode: "daily" })}
                disabled={!draft.enabled}
              />
              每天
            </label>
            <input
              type="time"
              value={draft.time}
              onChange={(event) => update({ time: event.target.value })}
              disabled={!draft.enabled || draft.mode !== "daily"}
            />
            <span className="inspection-schedule-hint">
              （{view.timezone}）
            </span>
            <span className="inspection-schedule-gap" />
            <label>
              <input
                type="radio"
                name="inspection-mode"
                checked={draft.mode === "interval"}
                onChange={() => update({ mode: "interval" })}
                disabled={!draft.enabled}
              />
              每隔
            </label>
            <input
              type="number"
              min={1}
              max={168}
              value={draft.interval_hours}
              onChange={(event) =>
                update({ interval_hours: Number(event.target.value) })
              }
              disabled={!draft.enabled || draft.mode !== "interval"}
            />
            <span>小时</span>
          </div>
          <div className="inspection-schedule-row">
            <span className="inspection-schedule-label">扫描范围</span>
            <span>最近</span>
            <input
              type="number"
              min={1}
              max={365}
              value={draft.days}
              onChange={(event) => update({ days: Number(event.target.value) })}
            />
            <span>天的问答</span>
            <span className="inspection-schedule-hint">
              手动点"立即巡检"也用这个范围
            </span>
          </div>
          <p className="inspection-hint">
            保存后立即生效，下一次执行时间从现在算起，不会马上补跑一次。定时巡检由
            worker 服务执行，worker 停止时不会执行。
          </p>
          <div className="inspection-action-buttons">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              取消
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
