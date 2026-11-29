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
