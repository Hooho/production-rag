import type { Overview as OverviewData } from "../../../../types/api/overview";
import Table from "../../../../components/Table/Table";
import { formatDuration } from "../../../../utils/format";
import { count, percent } from "../../utils/overviewFormat";
import { Panel } from "../Panel/Panel";
import { Empty } from "../Empty/Empty";
import { Breakdown } from "../Breakdown/Breakdown";
import panels from "../../OverviewPanels.module.css";

export function OverviewPipeline({ data }: { data: OverviewData }) {
  return (
    <section className={panels["ov-group"]}>
      <h2 className={panels["ov-group-title"]}>
        问答链路
        <small>一次问答从分流、意图识别、检索到失败的情况。</small>
      </h2>
      <div className={panels["ov-panels"]}>
        <Panel
          title="各阶段耗时"
          note="一次问答经过的各个步骤，按处理顺序。P95 最长的那一步通常就是要优化的地方。"
        >
          {data.stages.length === 0 ? (
            <Empty />
          ) : (
            <Table className={panels["ov-table"]}>
              <thead>
                <tr>
                  <th>阶段</th>
                  <th className={panels["num"]}>次数</th>
                  <th className={panels["num"]}>P50</th>
                  <th className={panels["num"]}>P95</th>
                  <th aria-hidden="true" />
                </tr>
              </thead>
              <tbody>
                {data.stages.map((stage) => {
                  const max =
                    Math.max(...data.stages.map((item) => item.p95_ms ?? 0)) ||
                    1;
                  return (
                    <tr key={stage.stage}>
                      <td>{stage.label}</td>
                      <td className={panels["num"]}>{count(stage.count)}</td>
                      <td className={panels["num"]}>
                        {formatDuration(stage.p50_ms)}
                      </td>
                      <td className={panels["num"]}>
                        {formatDuration(stage.p95_ms)}
                      </td>
                      <td className={panels["ov-bar-cell"]}>
                        <span
                          className={panels["ov-inline-bar"]}
                          style={{
                            width: `${((stage.p95_ms ?? 0) / max) * 100}%`,
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Panel>
        <Panel title="问题分流" note="每个问题被分到哪条处理路线。">
          <Breakdown
            items={data.routes.map((item) => ({
              key: item.route,
              label: item.label,
              count: item.count,
            }))}
          />
        </Panel>
        <Panel
          title="意图识别"
          note="每个问题依次尝试：规则 → 本地小模型 → 大模型，前一环认不出才交给下一环；大模型出错或没启用时由规则兜底。命中率 = 这一环命中 / 到达这一环的次数；占比 = 这一环命中 / 全部识别次数。"
        >
          {data.intent.runs === 0 ? (
            <Empty />
          ) : (
            <>
              <Table className={panels["ov-table"]}>
                <thead>
                  <tr>
                    <th>环节</th>
                    <th className={panels["num"]}>到达</th>
                    <th className={panels["num"]}>命中</th>
                    <th className={panels["num"]}>命中率</th>
                    <th className={panels["num"]}>占比</th>
                    <th aria-hidden="true" />
                  </tr>
                </thead>
                <tbody>
                  {data.intent.stages.map((stage) => (
                    <tr key={stage.stage}>
                      <td>{stage.label}</td>
                      <td className={panels["num"]}>{count(stage.reached)}</td>
                      <td className={panels["num"]}>{count(stage.accepted)}</td>
                      <td className={panels["num"]}>
                        {stage.stage === "fallback"
                          ? "—"
                          : percent(stage.hit_rate)}
                      </td>
                      <td className={panels["num"]}>{percent(stage.share)}</td>
                      <td className={panels["ov-bar-cell"]}>
                        <span
                          className={panels["ov-inline-bar"]}
                          style={{
                            width: `${(stage.share ?? 0) * 100}%`,
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {data.intent.fallback_causes.length > 0 && (
                <p className={panels["ov-codes"]}>
                  走到规则兜底的原因：
                  {data.intent.fallback_causes
                    .map((item) => `${item.label} ${item.count} 次`)
                    .join("，")}
                </p>
              )}
              {data.intent.stages.find((stage) => stage.stage === "small_model")
                ?.reached === 0 && (
                <p className={panels["ov-codes"]}>
                  本地小模型没有到达过：「系统管理 › RAG
                  配置」里没有开启本地小模型，规则认不出的问题直接交给大模型。
                </p>
              )}
            </>
          )}
        </Panel>
        <Panel title="检索" note="只统计走了知识检索的问答（含拒答）。">
          {data.retrieval.runs === 0 ? (
            <Empty />
          ) : (
            <dl className={panels["ov-facts"]}>
              <div>
                <dt>检索次数</dt>
                <dd>{count(data.retrieval.runs)}</dd>
              </div>
              <div>
                <dt>一段资料都没交给模型</dt>
                <dd>
                  {count(data.retrieval.returned_zero)} 次（
                  {percent(data.retrieval.returned_zero_rate)}）
                </dd>
              </div>
              <div>
                <dt>最相关资料得分（中位数）</dt>
                <dd>
                  {data.retrieval.top_score_p50 === null
                    ? "—"
                    : data.retrieval.top_score_p50.toFixed(2)}
                </dd>
              </div>
              <div>
                <dt>
                  最高分低于相关度阈值 {data.retrieval.min_score.toFixed(2)}
                </dt>
                <dd>{count(data.retrieval.below_threshold)} 次</dd>
              </div>
            </dl>
          )}
        </Panel>
        <Panel
          title="失败发生在"
          note="失败前最后完成的一步，失败出在它之后的那一步；具体错误到知识巡检的「系统问题」里看。"
        >
          {data.errors.stages.length === 0 ? (
            <Empty text="这段时间没有失败" />
          ) : (
            <>
              <Breakdown
                items={data.errors.stages.map((item) => ({
                  key: item.stage,
                  label: `${item.label}之后`,
                  count: item.count,
                }))}
              />
              <p className={panels["ov-codes"]}>
                状态码：
                {data.errors.codes
                  .map((item) => `${item.code} × ${item.count}`)
                  .join("，")}
              </p>
            </>
          )}
        </Panel>
      </div>
    </section>
  );
}
