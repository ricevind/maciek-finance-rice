import type { Meta, StoryObj } from "@storybook/react-vite";
import { Sparkline } from "./charts/Sparkline.tsx";
import { formatMoney } from "./money.ts";
import { Stat } from "./Stat.tsx";

const meta: Meta<typeof Stat> = { title: "Design/Stat", component: Stat };
export default meta;

type Story = StoryObj<typeof Stat>;

export const Income: Story = {
  args: {
    label: "Income this month",
    value: formatMoney(1_250_000),
    change: { text: "+8% vs last month", direction: "up" },
    trend: <Sparkline label="Income trend" values={[9, 10, 9, 11, 12, 12, 13]} />,
  },
};

export const Spending: Story = {
  args: {
    label: "Spending this month",
    value: formatMoney(640_000),
    change: { text: "+12% vs last month", direction: "down" },
  },
};
