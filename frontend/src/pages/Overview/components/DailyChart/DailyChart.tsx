import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { OverviewDay } from "../../../../types/api/overview";
import { shortDate } from "../../utils/overviewFormat";
import layout from "./DailyChart.module.css";

// 按天的单指标趋势图：一个纵轴，柱状（次数类）或折线（比例、耗时）。悬停或用左右方向键选中某一天，提示框写出当天的值。
export function DailyChart({
  title,
  days,
  kind,
  value,
  format,
  detail,
}: {
  title: string;
  days: OverviewDay[];
  kind: "bar" | "line";
  value: (day: OverviewDay) => number | null;
  format: (value: number | null) => string;
  detail?: (day: OverviewDay) => string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(480);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver((entries) =>
      setWidth(Math.max(260, Math.round(entries[0].contentRect.width))),
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  const height = 180;
  const margin = { top: 12, right: 8, bottom: 24, left: 56 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const values = days.map(value);
  const maxValue = Math.max(0, ...values.map((item) => item ?? 0));
  const top = maxValue > 0 ? niceCeil(maxValue) : 1;
  const step = plotWidth / days.length;
  const x = (index: number) => margin.left + step * index + step / 2;
  const y = (item: number) => margin.top + (1 - item / top) * plotHeight;
  const ticks = top === 1 && kind === "bar" ? [0, top] : [0, top / 2, top];
  // 横轴最多标 7 个日期，天数多时隔几天标一个。
  const labelEvery = Math.ceil(days.length / 7);
  let path = "";
  values.forEach((item, index) => {
    if (item === null) return;
    path += `${path && values[index - 1] !== null ? "L" : "M"}${x(index).toFixed(1)},${y(item).toFixed(1)}`;
  });
  function pick(event: ReactPointerEvent<SVGSVGElement>) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relative = ((event.clientX - rect.left) / rect.width) * width;
    setHover(
      Math.min(
        days.length - 1,
        Math.max(0, Math.floor((relative - margin.left) / step)),
      ),
    );
  }
  function onKey(event: ReactKeyboardEvent<SVGSVGElement>) {
    if (event.key === "ArrowRight")
      setHover((current) => Math.min(days.length - 1, (current ?? -1) + 1));
    if (event.key === "ArrowLeft")
      setHover((current) => Math.max(0, (current ?? days.length) - 1));
  }
  const hovered = hover === null ? null : days[hover];
  const barWidth = Math.max(2, Math.min(28, step - 2));
  const empty = values.every((item) => item === null || item === 0);
  return (
    <div className={layout["ov-chart"]}>
      <h3>{title}</h3>
      <div className={layout["ov-chart-frame"]} ref={frameRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title}，${days[0].date} 到 ${days[days.length - 1].date}`}
          tabIndex={0}
          onPointerMove={pick}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                className={layout["ov-grid"]}
                x1={margin.left}
                x2={margin.left + plotWidth}
                y1={y(tick)}
                y2={y(tick)}
              />
              <text
                className={layout["ov-axis"]}
                x={margin.left - 6}
                y={y(tick) + 4}
                textAnchor="end"
              >
                {format(tick)}
              </text>
            </g>
          ))}
          {days.map((day, index) =>
            index % labelEvery === 0 || index === days.length - 1 ? (
              <text
                key={day.date}
                className={layout["ov-axis"]}
                x={x(index)}
                y={height - 6}
                textAnchor="middle"
              >
                {shortDate(day.date)}
              </text>
            ) : null,
          )}
          {hovered && (
            <rect
              className={layout["ov-hover-band"]}
              x={margin.left + step * hover!}
              y={margin.top}
              width={step}
              height={plotHeight}
            />
          )}
          {kind === "bar" ? (
            values.map((item, index) =>
              item ? (
                <path
                  key={index}
                  className={layout["ov-bar"]}
                  d={barPath(
                    x(index) - barWidth / 2,
                    y(item),
                    barWidth,
                    margin.top + plotHeight - y(item),
                  )}
                />
              ) : null,
            )
          ) : (
            <>
              <path className={layout["ov-line"]} d={path} />
              {values.map((item, index) =>
                item === null ? null : (
                  <circle
                    key={index}
                    className={`${layout["ov-dot"]} ${hover === index ? "is-active" : ""}`}
                    cx={x(index)}
                    cy={y(item)}
                    r={hover === index ? 4.5 : days.length > 31 ? 0 : 2.5}
                  />
                ),
              )}
            </>
          )}
        </svg>
        {empty && (
          <div className={layout["ov-chart-empty"]}>这段时间没有数据</div>
        )}
        {hovered && (
          <div
            className={`${layout["ov-tooltip"]} ${hover! > days.length / 2 ? layout["is-left"] : ""}`}
            style={{ left: `${(x(hover!) / width) * 100}%` }}
          >
            <div className={layout["ov-tooltip-title"]}>{hovered.date}</div>
            <strong>{format(values[hover!])}</strong>
            {detail && <span>{detail(hovered)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// 纵轴上限取「好读」的数：1、2、4、6、8 乘 10 的幂（中间刻度是它的一半，也是整数）；比例类（不超过 1）按 10% 取整。
function niceCeil(value: number) {
  if (value <= 1 && value > 0 && value !== Math.round(value))
    return Math.min(1, Math.ceil(value * 10) / 10);
  const power = 10 ** Math.floor(Math.log10(value));
  for (const factor of [1, 2, 4, 6, 8, 10]) {
    if (factor * power >= value) return factor * power;
  }
  return 10 * power;
}

// 柱子：顶部两个角圆 4px，底部贴着横轴是直角。
function barPath(left: number, top: number, width: number, height: number) {
  const radius = Math.min(4, width / 2, height);
  return `M${left},${top + height}V${top + radius}Q${left},${top} ${left + radius},${top}H${left + width - radius}Q${left + width},${top} ${left + width},${top + radius}V${top + height}Z`;
}
