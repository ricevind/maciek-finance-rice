import type { StorybookConfig } from "@storybook/react-vite";
import type { PluginOption } from "vite";

const isCloudflarePlugin = (plugin: PluginOption) =>
  typeof plugin === "object" && plugin !== null && "name" in plugin && plugin.name.includes("cloudflare");

const config: StorybookConfig = {
  stories: ["../app/**/*.stories.tsx"],
  staticDirs: ["./public"],
  framework: "@storybook/react-vite",
  core: { disableTelemetry: true },
  typescript: { reactDocgen: false },
  viteFinal: (viteConfig) => ({
    ...viteConfig,
    plugins: (viteConfig.plugins ?? []).flat(Infinity as 1).filter((plugin) => !isCloudflarePlugin(plugin)),
  }),
};

export default config;
