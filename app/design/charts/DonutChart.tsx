import { arc, pie, type PieArcDatum } from "d3";
import { chartColor } from "./chartColors.ts";

export type Slice = { label: string; value: number };

type DonutChartProps = {
  slices: Slice[];
  size?: number;
  formatValue?: (value: number) => string;
  label: string;
};

const RING_RATIO = 0.62;
const PAD_ANGLE = 0.015;

export const DonutChart = ({ slices, size = 200, formatValue = String, label }: DonutChartProps) => {
  const radius = size / 2;
  const arcs = pie<Slice>()
    .value((slice) => slice.value)
    .sort(null)
    .padAngle(PAD_ANGLE)(slices);
  const toPath = arc<PieArcDatum<Slice>>()
    .innerRadius(radius * RING_RATIO)
    .outerRadius(radius)
    .cornerRadius(2);
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);

  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg width={size} height={size} role="img" aria-label={label}>
        <g transform={`translate(${radius},${radius})`}>
          {arcs.map((slice, index) => (
            <path key={slice.data.label} d={toPath(slice) ?? undefined} fill={chartColor(index)}>
              <title>{`${slice.data.label}: ${formatValue(slice.data.value)}`}</title>
            </path>
          ))}
          <text textAnchor="middle" dy="0.32em" className="fill-foreground text-sm font-medium">
            {formatValue(total)}
          </text>
        </g>
      </svg>
      <ul className="grid gap-1.5 text-sm">
        {slices.map((slice, index) => (
          <li key={slice.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-sm" style={{ background: chartColor(index) }} />
            <span className="text-muted-foreground">{slice.label}</span>
            <span className="ml-auto pl-4 font-medium">{formatValue(slice.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
