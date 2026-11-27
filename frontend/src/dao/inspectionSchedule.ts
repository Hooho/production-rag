import { request } from "./request";

// 定时巡检设置：daily 每天 time 执行，interval 每隔 interval_hours 小时；days 是扫描最近多少天的问答。
export type InspectionSchedule = {
  enabled: boolean;
  mode: "daily" | "interval";
  time: string;
  interval_hours: number;
  days: number;
  updated?: string | null;
  updated_by?: string | null;
};
export type InspectionScheduleView = {
  schedule: InspectionSchedule;
  next_run: string | null;
  last_scheduled_run: string | null;
  timezone: string;
};

export function getInspectionSchedule() {
  return request<InspectionScheduleView>("/inspection/schedule");
}

export function saveInspectionSchedule(
  payload: Pick<
    InspectionSchedule,
    "enabled" | "mode" | "time" | "interval_hours" | "days"
  >,
) {
  return request<InspectionScheduleView>("/inspection/schedule", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// 立即巡检，在服务端后台执行；完成后问题列表的 running 变为 false。
export function startInspection(days?: number) {
  return request<{ id: string; status: string }>("/inspection/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(days ? { days } : {}),
  });
}
