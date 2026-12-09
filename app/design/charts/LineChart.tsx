import { curveMonotoneX, extent, line, max, min, scaleLinear, scaleTime } from "d3";
import { chartColor } from "./chartColors.ts";
import { useElementWidth } from "./useElementWidth.ts";

export type LinePoint = { date: Date; value: number };
export type LineSeries = { name: string; points: LinePoint[] };

type LineChartProps = {
  series: LineSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  formatDate?: (date: Date) => string;
  label: string;
};

const MARGIN = { top: 12, right: 12, bottom: 24, left: 56 };
const Y_TICKS = 4;
const X_TICKS = 5;

const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const defaultFormatDate = (date: Date) => shortDate.format(date);
const EMPTY_DOMAIN: [Date, Date] = [new Date(0), new Date(0)];

export const LineChart = ({
  series,
  height = 240,
  formatValue = String,
  formatDate = defaultFormatDate,
  label,
}: LineChartProps) => {
  const [containerRef, width] = useElementWidth<HTMLDivElement>();
  const points = series.flatMap((entry) => entry.points);
  const [start, end] = extent(points, (point) => point.date);
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = height - MARGIN.top - MARGIN.bottom;

  const x = scaleTime()
    .domain(start && end ? [start, end] : EMPTY_DOMAIN)
    .range([0, innerWidth]);
  const y = scaleLinear()
    .domain([Math.min(0, min(points, (point) => point.value) ?? 0), max(points, (point) => point.value) ?? 1])
    .nice(Y_TICKS)
    .range([innerHeight, 0]);
  const path = line<LinePoint>()
    .x((point) => x(point.date))
    .y((point) => y(point.value))
    .curve(curveMonotoneX);

  return (
    <div ref={containerRef} className="w-full">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} className="overflow-visible">
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {y.ticks(Y_TICKS).map((tick) => (
              <g key={tick} transform={`translate(0,${y(tick)})`}>
                <line x2={innerWidth} className="stroke-border" />
                <text x={-8} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-xs">
                  {formatValue(tick)}
                </text>
              </g>
            ))}
            {x.ticks(X_TICKS).map((tick) => (
              <text
                key={tick.getTime()}
                x={x(tick)}
                y={innerHeight + 18}
                textAnchor="middle"
                className="fill-muted-foreground text-xs"
              >
                {formatDate(tick)}
              </text>
            ))}
            {series.map((entry, index) => (
              <path
                key={entry.name}
                d={path(entry.points) ?? undefined}
                fill="none"
                stroke={chartColor(index)}
                strokeWidth={2}
              />
            ))}
          </g>
        </svg>
      )}
    </div>
  );
};
