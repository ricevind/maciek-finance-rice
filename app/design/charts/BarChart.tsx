import { max, min, scaleBand, scaleLinear } from "d3";
import { useElementWidth } from "./useElementWidth.ts";

export type Bar = { label: string; value: number };

type BarChartProps = {
  bars: Bar[];
  height?: number;
  formatValue?: (value: number) => string;
  label: string;
};

const MARGIN = { top: 12, right: 12, bottom: 24, left: 56 };
const Y_TICKS = 4;
const BAR_PADDING = 0.25;

export const BarChart = ({ bars, height = 240, formatValue = String, label }: BarChartProps) => {
  const [containerRef, width] = useElementWidth<HTMLDivElement>();
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = height - MARGIN.top - MARGIN.bottom;

  const x = scaleBand()
    .domain(bars.map((bar) => bar.label))
    .range([0, innerWidth])
    .padding(BAR_PADDING);
  const y = scaleLinear()
    .domain([
      Math.min(0, min(bars, (bar) => bar.value) ?? 0),
      Math.max(0, max(bars, (bar) => bar.value) ?? 1),
    ])
    .nice(Y_TICKS)
    .range([innerHeight, 0]);

  return (
    <div ref={containerRef} className="w-full">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label}>
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {y.ticks(Y_TICKS).map((tick) => (
              <g key={tick} transform={`translate(0,${y(tick)})`}>
                <line x2={innerWidth} className={tick === 0 ? "stroke-foreground/40" : "stroke-border"} />
                <text x={-8} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-xs">
                  {formatValue(tick)}
                </text>
              </g>
            ))}
            {bars.map((bar) => (
              <g key={bar.label}>
                <rect
                  x={x(bar.label)}
                  y={y(Math.max(0, bar.value))}
                  width={x.bandwidth()}
                  height={Math.abs(y(bar.value) - y(0))}
                  rx={3}
                  className={bar.value < 0 ? "fill-expense" : "fill-income"}
                >
                  <title>{`${bar.label}: ${formatValue(bar.value)}`}</title>
                </rect>
                <text
                  x={(x(bar.label) ?? 0) + x.bandwidth() / 2}
                  y={innerHeight + 18}
                  textAnchor="middle"
                  className="fill-muted-foreground text-xs"
                >
                  {bar.label}
                </text>
              </g>
            ))}
          </g>
        </svg>
      )}
    </div>
  );
};
