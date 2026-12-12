---
covers:
  - package.json
  - .npmrc
  - vite.config.ts
  - tsconfig*.json
  - components.json
  - .vite-hooks/pre-commit
---

# Facts

## Runtime

- **Hosting:** one Cloudflare Worker `maciek-finance-rice` with Static Assets; only `/api/*` runs the Worker first.
- **API:** Hono under `/api`; `AppType` from `worker/index.ts` types `hc<AppType>` in `app/api/api-client.ts`.
- **Validation:** zod through `@hono/zod-validator` on every param and JSON body.
- **Database:** D1 `maciek-finance-rice-db` (EU jurisdiction), Drizzle ORM, migrations from `drizzle-kit`.
- **Auth:** Cloudflare Access JWT verified in the Worker; dev bypass behind `import.meta.env.DEV`.
- **MCP:** a second Worker `maciek-finance-mcp-rice` in `mcp/`: OAuth 2.1 by `@cloudflare/workers-oauth-provider`, sign-in through an Access for SaaS (OIDC) app, the app reached only through the `FinanceRpc` service binding. Not a module of mcp-rice.

## App

- **SPA:** React 19, rendered in the browser. No SSR or RSC.
- **Platform:** installable PWA on Android, iOS and desktop. One app with responsive layouts, not separate mobile and desktop apps.
- **Routing:** TanStack Router with code-based routes in `app/router.tsx`. Not file-based.
- **Server state:** TanStack Query through `app/api/*.api.ts` option factories.
- **Styling:** Tailwind CSS v4 with tokens in `app/index.css`. No CSS-in-JS.
- **Components:** shadcn/ui on Base UI, copied into `app/design/ui/`. Not Radix.
- **Charts:** d3 for scales and shapes; React renders the SVG. d3 never touches the DOM.

## Tooling

- **Toolchain:** Vite+ (`vp`): dev, build, test (Vitest), lint (Oxlint), fmt (Oxfmt), check. Config lives in `vite.config.ts`.
- **Tests:** Vitest in workerd through `@cloudflare/vitest-plugin`.
- **Hooks:** Vite+ hooks; `.vite-hooks/pre-commit` runs `vp staged`, `wiki:check`, `typecheck` and `test`. Not husky.
- **Packages:** npm only; `.npmrc` keeps `ignore-scripts=true` and `min-release-age=5`.
