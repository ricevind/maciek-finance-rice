import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

const meta: Meta = {
  title: "Pages/Liabilities",
  render: () => <></>,
  parameters: { route: "/liabilities", layout: "fullscreen" },
};
export default meta;

type Story = StoryObj;

export const List: Story = {};

export const Detail: Story = {
  parameters: { route: "/liabilities/1" },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText("Pozostało do spłaty")).toBeVisible();
  },
};
