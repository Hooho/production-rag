import { useEffect, useState } from "react";
import Table from "../../components/Table/Table";
import { getOverview } from "../../dao/overview";
import type { Overview as OverviewData } from "../../types/api/overview";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../components/LoadingSkeleton/LoadingSkeleton";
import { OverviewSummary } from "./components/OverviewSummary/OverviewSummary";
import { OverviewTrends } from "./components/OverviewTrends/OverviewTrends";
import { OverviewPipeline } from "./components/OverviewPipeline/OverviewPipeline";
import { OverviewFeedback } from "./components/OverviewFeedback/OverviewFeedback";
import { OverviewSecurity } from "./components/OverviewSecurity/OverviewSecurity";
import { OverviewImports } from "./components/OverviewImports/OverviewImports";
import layout from "./Overview.module.css";
import panels from "./OverviewPanels.module.css";

// 运行概览：近 7 / 30 / 90 天线上问答的量、失败、拒答、耗时、Token 和反馈。数据来自问答记录、失败记录和反馈三张表，
// 看的是按天的趋势；单条问答怎么处理的，到知识问答的处理过程或知识巡检里看。

const RANGES = [7, 30, 90];

export default function Overview() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setError("");
    getOverview(days)
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, [days]);
  const totals = data?.totals;
  return (
    <div className={layout["ov-page"]}>
      <header className={"topbar" + " " + layout["ov-topbar"]}>
        <div>
          <h1>运行概览</h1>
          <p className={layout["ov-subtitle"]}>
            线上问答按天的趋势：用了多少、失败多少、答不上来多少、多快、花了多少
            Token、用户满不满意。{data && `日期按 ${data.timezone} 计算。`}
          </p>
        </div>
        <div className={layout["ov-range"]} role="group" aria-label="时间范围">
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              className={value === days ? layout["is-selected"] : ""}
              aria-pressed={value === days}
              onClick={() => setDays(value)}
            >
              近 {value} 天
            </button>
          ))}
        </div>
      </header>
      {error && <div className="field-error">{error}</div>}
      {!data && !error && (
        <LoadingSkeleton label="正在加载运行概览">
          <div className={layout["ov-tiles"]}>
            {RANGES.concat(RANGES).map((item, index) => (
              <SkeletonBlock
                key={index}
                className={panels["ov-skeleton-tile"]}
              />
            ))}
          </div>
          <SkeletonBlock className={panels["ov-skeleton-chart"]} />
          <Table loading columnCount={5} className={panels["ov-table"]} />
        </LoadingSkeleton>
      )}
      {data && totals && (
        <>
          <OverviewSummary data={data} />
          <OverviewTrends data={data} />
          <OverviewPipeline data={data} />
          <OverviewFeedback data={data} />
          <OverviewSecurity data={data} />
          <OverviewImports data={data} />
          <p className={panels["ov-footnote"]}>
            Token
            只统计生成回答这一步（意图识别、问题改写、充分性判断、分片说明用的大模型调用没有算进来）。提问次数
            = 成功的问答 + 失败的问答。
          </p>
        </>
      )}
    </div>
  );
}
