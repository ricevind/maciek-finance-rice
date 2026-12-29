import { cloudflare } from "@cloudflare/vite-plugin";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

const generatedFiles = [
  "worker-configuration.d.ts",
  "mcp/worker-configuration.d.ts",
  "migrations/**",
  "docs/index/**",
  ".storybook/public/**",
];

export default defineConfig(({ command, mode }) => {
  if (command === "serve") {
    process.env.ACCESS_TEAM_DOMAIN ??= "dev.cloudflareaccess.com";
    process.env.ACCESS_AUD ??= "dev-aud";
  }
  return {
    // Tests run inside workerd through cloudflareTest; the app plugins would start a second runtime.
    plugins:
      mode === "test"
        ? [
            cloudflareTest(async () => ({
              wrangler: { configPath: "./wrangler.jsonc" },
              miniflare: {
                bindings: {
                  ACCESS_TEAM_DOMAIN: "test.cloudflareaccess.com",
                  ACCESS_AUD: "test-aud",
                  TEST_MIGRATIONS: await readD1Migrations("./migrations"),
                },
              },
            })),
          ]
        : [tailwindcss(), react(), cloudflare()],
    resolve: {
      tsconfigPaths: true,
    },
    test: {
      include: ["worker/**/*.test.ts", "app/**/*.test.ts", "mcp/src/**/*.test.ts"],
      setupFiles: ["./worker/db/apply-migrations.setup.ts"],
    },
    lint: {
      plugins: ["react", "typescript", "oxc"],
      ignorePatterns: [...generatedFiles, "scripts/wiki.mjs", "storybook-static/**", "dist/**"],
      // tsrs (beta) misses Storybook's re-exported types; `npm run typecheck` (tsc -b) is the type gate.
      options: {
        typeAware: true,
        typeCheck: false,
      },
      rules: {
        "react/rules-of-hooks": "error",
        "react/only-export-components": ["warn", { allowConstantExport: true }],
      },
      overrides: [
        {
          files: ["app/design/ui/**", ".storybook/**"],
          rules: { "react/only-export-components": "off" },
        },
        {
          files: ["app/design/**"],
          rules: {
            "no-restricted-imports": [
              "error",
              {
                patterns: [
                  { group: ["@api/*"], message: "Design components cannot import API modules." },
                  { group: ["@tanstack/*"], message: "Design components cannot import TanStack." },
                ],
              },
            ],
          },
        },
      ],
    },
    fmt: {
      printWidth: 110,
      ignorePatterns: [...generatedFiles, "scripts/wiki.mjs"],
    },
    staged: {
      "*": "vp check --fix",
    },
  };
});
