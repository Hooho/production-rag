import type { Overview as OverviewData } from "../../../../types/api/overview";
import { formatDuration } from "../../../../utils/format";
import { count, percent } from "../../utils/overviewFormat";
import { DailyChart } from "../DailyChart/DailyChart";
import layout from "../../Overview.module.css";

export function OverviewTrends({ data }: { data: OverviewData }) {
  return (
    <section className={layout["ov-charts"]}>
      <DailyChart
        title="每天提问次数"
        days={data.daily}
        kind="bar"
        value={(day) => day.requests}
        format={count}
      />
      <DailyChart
        title="每天失败次数"
        days={data.daily}
        kind="bar"
        value={(day) => day.errors}
        format={count}
        detail={(day) => `失败率 ${percent(day.error_rate)}`}
      />
      <DailyChart
        title="每天拒答率（知识问答）"
        days={data.daily}
        kind="line"
        value={(day) => day.refusal_rate}
        format={percent}
        detail={(day) => `${day.refused} / ${day.knowledge} 次`}
      />
      <DailyChart
        title="每天 P95 耗时"
        days={data.daily}
        kind="line"
        value={(day) => day.p95_ms}
        format={formatDuration}
        detail={(day) => `P50 ${formatDuration(day.p50_ms)}`}
      />
      <DailyChart
        title="每天回答 Token"
        days={data.daily}
        kind="bar"
        value={(day) => day.tokens}
        format={count}
      />
      <DailyChart
        title="每天点踩数"
        days={data.daily}
        kind="bar"
        value={(day) => day.down}
        format={count}
        detail={(day) => `点赞 ${day.up}`}
      />
    </section>
  );
}
