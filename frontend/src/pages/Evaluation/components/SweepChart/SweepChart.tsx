import styles from "./SweepChart.module.css";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { EvalSweepPoint } from "../../../../types/api/evalMetrics";
import { formatPercent } from "../../utils/evalMetrics";

const SWEEP_SERIES = [
  { key: "false_reject_rate" as const, label: "误杀率", className: "series-1" },
  { key: "false_accept_rate" as const, label: "漏放率", className: "series-2" },
  {
    key: "recall_final" as const,
    label: "过滤后 Recall",
    className: "series-3",
  },
];

// 折线图：一个纵轴（0~100% 的比例），横轴是阈值；悬停时竖线吸附到最近的阈值，提示框列出三条线在该点的值。
export function SweepChart({
  sweep,
  current,
}: {
  sweep: EvalSweepPoint[];
  current: number | null;
}) {
  // 按容器实际宽度绘制，而不是固定 viewBox 再整体缩放：缩放会把坐标轴文字一起放大或缩小，宽屏上字很大、手机上字太小。
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver((entries) =>
      setWidth(Math.max(300, Math.round(entries[0].contentRect.width))),
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  const height = width < 520 ? 260 : 300;
  const margin = {
    top: 16,
    right: width < 520 ? 88 : 116,
    bottom: 40,
    left: 44,
  };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const minX = sweep[0].threshold;
  const maxX = sweep[sweep.length - 1].threshold;
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const x = (value: number) =>
    margin.left + ((value - minX) / (maxX - minX)) * plotWidth;
  const y = (value: number) => margin.top + (1 - value) * plotHeight;
  const paths = useMemo(
    () =>
      SWEEP_SERIES.map((series) => {
        let d = "";
        for (const point of sweep) {
          const value = point[series.key];
          if (value === null) continue;
          d += `${d ? "L" : "M"}${x(point.threshold).toFixed(1)},${y(value).toFixed(1)}`;
        }
        return { ...series, d };
      }),
    [sweep, width, height],
  );
  // 终点标签按数值排好后留出最小间距，避免三条线收尾接近时文字重叠。
  const endLabels = SWEEP_SERIES.map((series) => ({
    ...series,
    value: sweep[sweep.length - 1][series.key] ?? 0,
  })).sort((a, b) => b.value - a.value);
  let lastY = -Infinity;
  const placed = endLabels.map((item) => {
    const target = Math.max(y(item.value), lastY + 15);
    lastY = target;
    return { ...item, labelY: target };
  });
  function pick(event: ReactPointerEvent<SVGSVGElement>) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relative = ((event.clientX - rect.left) / rect.width) * width;
    let nearest = 0;
    for (let index = 0; index < sweep.length; index += 1) {
      if (
        Math.abs(x(sweep[index].threshold) - relative) <
        Math.abs(x(sweep[nearest].threshold) - relative)
      )
        nearest = index;
    }
    setHover(nearest);
  }
  function onKey(event: ReactKeyboardEvent<SVGSVGElement>) {
    if (event.key === "ArrowRight")
      setHover((value) => Math.min(sweep.length - 1, (value ?? -1) + 1));
    if (event.key === "ArrowLeft")
      setHover((value) => Math.max(0, (value ?? sweep.length) - 1));
  }
  const hovered = hover === null ? null : sweep[hover];
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  // 窄屏时横轴只标 0.2、0.4…，避免刻度文字挤在一起。
  const tickStep = width < 520 ? 20 : 10;
  const xTicks = sweep.filter(
    (point) => Math.round(point.threshold * 100) % tickStep === 0,
  );
  return (
    <div className={styles["ev-chart"]}>
      <div className={styles["ev-legend"]}>
        {SWEEP_SERIES.map((series) => (
          <span key={series.key}>
            <i
              className={`${styles["ev-line-key"]} ${styles[series.className]}`}
            />
            {series.label}
          </span>
        ))}
        {current !== null && (
          <span>
            <i
              className={`${styles["ev-line-key"]} ${styles["is-threshold"]}`}
            />
            当前阈值 {current.toFixed(2)}
          </span>
        )}
      </div>
      <div className={styles["ev-chart-frame"]} ref={frameRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="阈值扫描折线图：误杀率、漏放率和过滤后召回率随阈值变化"
          tabIndex={0}
          onPointerMove={pick}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                className={styles["ev-grid"]}
                x1={margin.left}
                x2={margin.left + plotWidth}
                y1={y(tick)}
                y2={y(tick)}
              />
              <text
                className={styles["ev-axis"]}
                x={margin.left - 8}
                y={y(tick) + 4}
                textAnchor="end"
              >
                {tick * 100}%
              </text>
            </g>
          ))}
          {xTicks.map((point) => (
            <text
              key={point.threshold}
              className={styles["ev-axis"]}
              x={x(point.threshold)}
              y={height - margin.bottom + 18}
              textAnchor="middle"
            >
              {point.threshold.toFixed(1)}
            </text>
          ))}
          <text
            className={styles["ev-axis"]}
            x={margin.left + plotWidth / 2}
            y={height - 4}
            textAnchor="middle"
          >
            重排概率阈值
          </text>
          {current !== null && current >= minX && current <= maxX && (
            <g>
              <line
                className={styles["ev-threshold"]}
                x1={x(current)}
                x2={x(current)}
                y1={margin.top}
                y2={margin.top + plotHeight}
              />
              <text
                className={styles["ev-threshold-label"]}
                x={x(current) + 5}
                y={margin.top + plotHeight - 6}
              >
                当前 {current.toFixed(2)}
              </text>
            </g>
          )}
          {paths.map((series) => (
            <path
              key={series.key}
              className={`${styles["ev-series"]} ${styles[series.className]}`}
              d={series.d}
            />
          ))}
          {placed.map((item) => (
            <text
              key={item.key}
              className={styles["ev-end-label"]}
              x={margin.left + plotWidth + 8}
              y={item.labelY + 4}
            >
              {width < 520
                ? formatPercent(item.value)
                : `${item.label} ${formatPercent(item.value)}`}
            </text>
          ))}
          {hovered && (
            <g>
              <line
                className={styles["ev-crosshair"]}
                x1={x(hovered.threshold)}
                x2={x(hovered.threshold)}
                y1={margin.top}
                y2={margin.top + plotHeight}
              />
              {SWEEP_SERIES.map((series) =>
                hovered[series.key] === null ? null : (
                  <circle
                    key={series.key}
                    className={`${styles["ev-dot"]} ${styles[series.className]}`}
                    cx={x(hovered.threshold)}
                    cy={y(hovered[series.key] as number)}
                    r={4.5}
                  />
                ),
              )}
            </g>
          )}
        </svg>
        {hovered && (
          <div
            className={styles["ev-tooltip"]}
            style={{ left: `${(x(hovered.threshold) / width) * 100}%` }}
          >
            <div className={styles["ev-tooltip-title"]}>
              阈值 {hovered.threshold.toFixed(2)}
            </div>
            {SWEEP_SERIES.map((series) => (
              <div key={series.key} className={styles["ev-tooltip-row"]}>
                <i
                  className={`${styles["ev-line-key"]} ${styles[series.className]}`}
                />
                <strong>{formatPercent(hovered[series.key])}</strong>
                <span>{series.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
