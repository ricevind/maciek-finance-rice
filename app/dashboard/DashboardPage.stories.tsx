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
    await expect(await within(canvasElement).findByRole("heading", { name: "Hi, Maciek" })).toBeVisible();
  },
};
