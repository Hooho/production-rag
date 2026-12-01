import type { Overview as OverviewData } from "../../../../types/api/overview";
import Table from "../../../../components/Table/Table";
import { formatDuration } from "../../../../utils/format";
import { count, percent } from "../../utils/overviewFormat";
import { Panel } from "../Panel/Panel";
import { Empty } from "../Empty/Empty";
import { Breakdown } from "../Breakdown/Breakdown";
import panels from "../../OverviewPanels.module.css";

export function OverviewImports({ data }: { data: OverviewData }) {
  return (
    <section className={panels["ov-group"]}>
      <h2 className={panels["ov-group-title"]}>
        文档导入
        <small>这段时间上传的文档版本：耗时、结果和省下的计算。</small>
      </h2>
      <div className={panels["ov-panels"]}>
        <Panel
          title="文档导入耗时"
          note={`这段时间上传的 ${count(data.imports.versions)} 个版本，各步骤按处理顺序；占比 = 这一步总耗时 / 全部步骤总耗时，占比最高的就是导入最该优化的地方。`}
        >
          {data.imports.steps.length === 0 ? (
            <Empty text="这段时间没有导入文档" />
          ) : (
            <>
              <Table className={panels["ov-table"]}>
                <thead>
                  <tr>
                    <th>步骤</th>
                    <th className={panels["num"]}>次数</th>
                    <th className={panels["num"]}>平均</th>
                    <th className={panels["num"]}>P95</th>
                    <th className={panels["num"]}>占比</th>
                    <th aria-hidden="true" />
                  </tr>
                </thead>
                <tbody>
                  {data.imports.steps.map((step) => (
                    <tr key={step.step}>
                      <td>{step.label}</td>
                      <td className={panels["num"]}>{count(step.count)}</td>
                      <td className={panels["num"]}>
                        {formatDuration(step.avg_ms)}
                      </td>
                      <td className={panels["num"]}>
                        {formatDuration(step.p95_ms)}
                      </td>
                      <td className={panels["num"]}>{percent(step.share)}</td>
                      <td className={panels["ov-bar-cell"]}>
                        <span
                          className={panels["ov-inline-bar"]}
                          style={{ width: `${(step.share ?? 0) * 100}%` }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {data.imports.slowest.length > 0 && (
                <>
                  <h3 className={panels["ov-sub"]}>最慢的版本</h3>
                  <ul className={panels["ov-slowest"]}>
                    {data.imports.slowest.map((item) => (
                      <li key={item.document_id}>
                        <a href={`/knowledge/${item.document_id}`}>
                          {item.title ?? item.document_id}
                        </a>
                        <span>
                          {formatDuration(item.total_ms)}，最慢的是
                          {item.slowest_step} {formatDuration(item.slowest_ms)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </Panel>
        <Panel
          title="文档导入结果"
          note="成功 = 已上架（含之后被新版本取代的）。扫描有问题、待审核、待上架的版本还没有生效。"
        >
          <Breakdown
            items={data.imports.results}
            emptyText="这段时间没有导入文档"
          />
          {data.imports.versions > 0 && (
            <dl className={panels["ov-facts"]}>
              <div>
                <dt>写入出错后自动重试成功或仍在重试</dt>
                <dd>{count(data.imports.retried)} 个版本</dd>
              </div>
              <div>
                <dt>向量复用（增量更新 + 跨用户复制）</dt>
                <dd>
                  {percent(data.imports.savings.vector_reuse_rate)}（复用{" "}
                  {count(data.imports.savings.reused_vectors)}，新算{" "}
                  {count(data.imports.savings.embedded_vectors)}）
                </dd>
              </div>
              <div>
                <dt>分片上下文命中缓存</dt>
                <dd>
                  {percent(data.imports.savings.context_cache_rate)}（
                  {count(data.imports.savings.context_cached)} /{" "}
                  {count(data.imports.savings.context_generated)}）
                </dd>
              </div>
              <div>
                <dt>直接复制别人已处理好的结果</dt>
                <dd>{count(data.imports.savings.copied)} 次</dd>
              </div>
            </dl>
          )}
        </Panel>
      </div>
    </section>
  );
}
