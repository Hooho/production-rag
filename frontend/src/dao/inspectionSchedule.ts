import type {
  InspectionSchedule,
  InspectionScheduleView,
} from "../types/api/inspectionSchedule";
import { request } from "./request";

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
