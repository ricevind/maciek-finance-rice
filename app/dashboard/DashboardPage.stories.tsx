import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

const meta: Meta = {
  title: "Pages/Dashboard",
  render: () => <></>,
  parameters: { route: "/", layout: "fullscreen" },
};
export default meta;

type Story = StoryObj;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole("heading", { name: "Pulpit" })).toBeVisible();
    await expect(canvas.getByText("Wpływy w miesiącu")).toBeVisible();
  },
};

export const Phone: Story = { globals: { viewport: { value: "mobile2" } } };
