import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

const meta: Meta = {
  title: "Pages/Invoices",
  render: () => <></>,
  parameters: { route: "/invoices", layout: "fullscreen" },
};
export default meta;

type Story = StoryObj;

export const List: Story = {
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText("FV/41/2026")).toBeVisible();
  },
};

export const Detail: Story = { parameters: { route: "/invoices/1" } };
