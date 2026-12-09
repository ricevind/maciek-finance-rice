import type { Meta, StoryObj } from "@storybook/react-vite";
import { formatCompactMoney, formatMoney } from "../money.ts";
import { BarChart } from "./BarChart.tsx";
import { DonutChart } from "./DonutChart.tsx";
import { LineChart } from "./LineChart.tsx";
import { Sparkline } from "./Sparkline.tsx";

const meta: Meta = { title: "Design/Charts" };
export default meta;

type Story = StoryObj;

const DAY_MS = 86_400_000;
const START = Date.UTC(2026, 0, 1);
const balance = Array.from({ length: 90 }, (_, day) => ({
  date: new Date(START + day * DAY_MS),
  value: 1_200_000 + day * 4_000 + Math.round(Math.sin(day / 6) * 90_000),
}));

export const Line: Story = {
  render: () => (
    <LineChart
      label="Balance over time"
      series={[{ name: "Balance", points: balance }]}
      formatValue={(value) => formatCompactMoney(value)}
    />
  ),
};

export const Bars: Story = {
  render: () => (
    <BarChart
      label="Monthly net"
      bars={[
        { label: "Jan", value: 240_000 },
        { label: "Feb", value: -80_000 },
        { label: "Mar", value: 310_000 },
        { label: "Apr", value: 120_000 },
        { label: "May", value: -150_000 },
        { label: "Jun", value: 200_000 },
      ]}
      formatValue={(value) => formatCompactMoney(value)}
    />
  ),
};

export const Donut: Story = {
  render: () => (
    <DonutChart
      label="Spending by category"
      slices={[
        { label: "Housing", value: 320_000 },
        { label: "Food", value: 140_000 },
        { label: "Transport", value: 60_000 },
        { label: "Fun", value: 45_000 },
        { label: "Other", value: 30_000 },
      ]}
      formatValue={(value) => formatMoney(value)}
    />
  ),
};

export const SparklineUpAndDown: Story = {
  render: () => (
    <div className="flex gap-6">
      <Sparkline label="Rising" values={[3, 4, 3, 5, 6, 5, 8]} />
      <Sparkline label="Falling" values={[8, 7, 7, 5, 6, 4, 3]} />
    </div>
  ),
};
