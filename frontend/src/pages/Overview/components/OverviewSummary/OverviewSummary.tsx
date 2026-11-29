import type { Overview as OverviewData } from "../../../../types/api/overview";
import { formatDuration } from "../../../../utils/format";
import { count, percent } from "../../utils/overviewFormat";
import { Tile } from "../Tile/Tile";
import layout from "../../Overview.module.css";

export function OverviewSummary({ data }: { data: OverviewData }) {
  const { totals } = data;
  return (
    <section className={layout["ov-tiles"]}>
      <Tile
        label="提问次数"
        value={count(totals.requests)}
        note={`成功 ${count(totals.runs)}，失败 ${count(totals.errors)}`}
      />
      <Tile
        label="失败率"
        value={percent(totals.error_rate)}
        note="处理出错、没有返回回答的比例"
      />
      <Tile
        label="拒答率"
        value={percent(totals.refusal_rate)}
        note={`知识问答 ${count(totals.knowledge)} 次，回答资料不足 ${count(totals.refused)} 次`}
      />
      <Tile
        label="耗时 P95"
        value={formatDuration(totals.p95_ms)}
        note={`95% 的问答在这个时间内完成；P50（一半的问答）${formatDuration(totals.p50_ms)}`}
      />
      <Tile
        label="点踩率"
        value={percent(totals.down_rate)}
        note={`收到反馈 ${count(totals.feedback)} 条：赞 ${count(totals.up)}，踩 ${count(totals.down)}`}
      />
      <Tile
        label="回答 Token"
        value={count(totals.tokens.total)}
        note={
          totals.avg_tokens
            ? `平均每次 ${count(totals.avg_tokens)}（输入 ${count(totals.tokens.input)}，输出 ${count(totals.tokens.output)}）`
            : "这段时间没有记录到 Token 用量"
        }
      />
    </section>
  );
}
