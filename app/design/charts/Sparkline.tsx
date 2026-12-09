import { extent, line, scaleLinear } from "d3";

type SparklineProps = {
  values: number[];
  width?: number;
  height?: number;
  label: string;
};

const STROKE_WIDTH = 1.5;

export const Sparkline = ({ values, width = 96, height = 28, label }: SparklineProps) => {
  const [low = 0, high = 1] = extent(values);
  const x = scaleLinear()
    .domain([0, Math.max(1, values.length - 1)])
    .range([0, width]);
  const y = scaleLinear()
    .domain([low, high === low ? low + 1 : high])
    .range([height - STROKE_WIDTH, STROKE_WIDTH]);
  const path = line<number>()
    .x((_value, index) => x(index))
    .y((value) => y(value));
  const trendUp = (values.at(-1) ?? 0) >= (values[0] ?? 0);

  return (
    <svg width={width} height={height} role="img" aria-label={label}>
      <path
        d={path(values) ?? undefined}
        fill="none"
        strokeWidth={STROKE_WIDTH}
        className={trendUp ? "stroke-income" : "stroke-expense"}
      />
    </svg>
  );
};
