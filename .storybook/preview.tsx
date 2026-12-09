import "../app/index.css";

import type { Decorator, Preview } from "@storybook/react-vite";
import { apiMockLoader } from "./msw.ts";
import { routeDecorator } from "./routeDecorator.tsx";

const colorSchemeDecorator: Decorator = (Story, { globals }) => {
  document.documentElement.classList.toggle("dark", globals.theme === "dark");
  return <Story />;
};

const preview: Preview = {
  loaders: [apiMockLoader],
  parameters: {
    layout: "padded",
    viewport: {
      options: {
        mobile: { name: "Mobile", styles: { width: "390px", height: "844px" } },
        desktop: { name: "Desktop", styles: { width: "1280px", height: "800px" } },
      },
    },
  },
  globalTypes: {
    theme: {
      description: "Color scheme",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light" },
  decorators: [routeDecorator, colorSchemeDecorator],
};

export default preview;
