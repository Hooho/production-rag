import Table from "../../../../components/Table/Table";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { formatDurationDelta } from "../../../../utils/format";
import { formatMetric } from "../../utils/evalMetrics";
import { metricLabel } from "../../utils/evalMetrics";
import { METRIC_HINTS } from "../../utils/evalMetrics";

// 消融实验与参数对比：每一组只改一个因素，和基线逐项比较，差值标出变好或变差。
export function VariantPanel({ run }: { run: EvalRun }) {
  const variants = run.variants ?? [];
  if (variants.length === 0)
    return (
      <div className="ev-empty">
        <h3>这次评测没有包含实验组</h3>
        <p>发起时勾选「消融实验」或「参数对比」才有。</p>
      </div>
    );
  const keys = [
    "recall_pool",
    "recall_top",
    "recall_final",
    "mrr_top",
    "false_reject_rate",
    "false_accept_rate",
    "latency_avg_ms",
  ];
  const lower = new Set([
    "false_reject_rate",
    "false_accept_rate",
    "latency_avg_ms",
  ]);
  const baseline = run.summary ?? {};
  function cell(key: string, value: number | null | undefined) {
    const base = baseline[key];
    if (
      value === null ||
      value === undefined ||
      base === null ||
      base === undefined
    )
      return (
        <td key={key} className="num">
          {formatMetric(key, value)}
        </td>
      );
    const delta = value - base;
    // 与后端对比规则一致：耗时差不超过 5 毫秒或 10% 视为自然波动。
    const tolerance = key.includes("_ms")
      ? Math.max(5, Math.abs(base) * 0.1)
      : 1e-6;
    const change =
      Math.abs(delta) <= tolerance
        ? "same"
        : delta > 0 !== lower.has(key)
          ? "better"
          : "worse";
    // 耗时差值以前只有数字、没有单位，改成带正负号的时分秒。
    const text = key.includes("_ms")
      ? formatDurationDelta(delta)
      : key.startsWith("mrr")
        ? `${delta > 0 ? "+" : ""}${delta.toFixed(3)}`
        : `${delta > 0 ? "+" : ""}${(delta * 100).toFixed(1)}`;
    return (
      <td key={key} className="num">
        {formatMetric(key, value)}
        <small className={`ev-delta is-${change}`}>
          {change === "same"
            ? "持平"
            : `${change === "better" ? "变好" : "变差"} ${text}`}
        </small>
      </td>
    );
  }
  const groups: Record<string, typeof variants> = {};
  for (const variant of variants) (groups[variant.suite] ??= []).push(variant);
  return (
    <div>
      <p className="ev-muted-note">
        差值相对基线。没有重排的几组也没有阈值过滤，漏放率会偏高。
      </p>
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table"
      >
        <thead>
          <tr>
            <th>配置</th>
            {keys.map((key) => (
              <th key={key} className="num" title={METRIC_HINTS[key]}>
                {metricLabel(key, run)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="is-current">
            <td>基线（当前配置）</td>
            {keys.map((key) => (
              <td key={key} className="num">
                {formatMetric(key, baseline[key])}
              </td>
            ))}
          </tr>
          {Object.entries(groups).map(([suite, items]) => [
            <tr key={suite} className="ev-group-row">
              <td colSpan={keys.length + 1}>
                {suite === "ablation"
                  ? "消融实验：去掉一个组件，看它贡献了多少"
                  : "参数对比：凭经验定的参数换一个值会怎样"}
              </td>
            </tr>,
            ...items.map((variant) => (
              <tr key={variant.name}>
                <td>{variant.label}</td>
                {keys.map((key) => cell(key, variant.summary[key]))}
              </tr>
            )),
          ])}
        </tbody>
      </Table>
    </div>
  );
}
