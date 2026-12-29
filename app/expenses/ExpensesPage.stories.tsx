import type { Meta, StoryObj } from "@storybook/react-vite";

const meta: Meta = {
  title: "Pages/Expenses",
  render: () => <></>,
  parameters: { route: "/expenses", layout: "fullscreen" },
};
export default meta;

type Story = StoryObj;

export const Month: Story = {};
export const Detail: Story = { parameters: { route: "/expenses/1" } };
