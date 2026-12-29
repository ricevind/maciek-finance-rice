# CLAUDE

Project-specific guidance for AI coding agents.

<!-- PROJECT:START -->

Maciek Finance · personal finance tracker · Cloudflare Workers
Deploy target: workers.dev
Knowledge base: `docs/README.md`. Read `docs/wiki/*.md` and every `docs/wiki/*/glossary.md` before work; use their words.

STACK:

- Worker: Hono under `/api`, `export type AppType` from `worker/index.ts` for the typed client.
- App: React 19 SPA (no SSR/RSC), TanStack Router (CODE-based routes in `app/router.tsx`, no file-based routing), TanStack Query, Hono `hc<AppType>` in `app/api/api-client.ts`.
- UI: Tailwind CSS v4 (`@tailwindcss/vite`), tokens in `app/index.css` (`:root` / `.dark`, exposed via `@theme inline`). shadcn/ui on Base UI (`components.json`, style `base-nova`), copied into `app/design/ui/`. No StyleX, no Astryx, no Radix.
- Charts: d3 for scales/shapes/paths only; React renders the SVG (`app/design/charts/`). d3 never selects or mutates the DOM.
- DB: D1 `maciek-finance-rice-db` (EU jurisdiction, id in `wrangler.jsonc`), Drizzle ORM, schema in `worker/db/schema.ts`.
- Auth: Cloudflare Access in front of the Worker. `worker/auth/access.ts` verifies `Cf-Access-Jwt-Assertion` (iss + aud) on every route after `/api/health`. Dev bypass guarded by `import.meta.env.DEV` (stripped from prod bundle).

TOOLING:

- Vite+ (`vite-plus`, CLI `vp`) is the toolchain: `vp dev`, `vp build`, `vp test` (Vitest 5), `vp lint` (Oxlint), `vp fmt` (Oxfmt), `vp check` (fmt + lint + type-aware lint). All config lives in `vite.config.ts` (`lint`, `fmt`, `test`, `staged` blocks) — no `.oxlintrc.json`, no `vitest.config.ts`. Docs: `node_modules/vite-plus/docs`.
- `vite` and `vitest` are pinned to the Vite+ bundled versions in `devDependencies` and `overrides`; bump them together with `vite-plus`.
- Tests: `vp test` runs in workerd via `@cloudflare/vitest-plugin`; `vite.config.ts` swaps to `cloudflareTest` when `mode === "test"`. Call the worker via `exports.default.fetch` from `cloudflare:workers`.
- Git hooks: Vite+ hooks. `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix`), `wiki:check`, `typecheck`, `test`. Install once per clone with `npx vp hooks enable`. Never commit with `--no-verify`.
- Cloudflare CLI is `wrangler` (devDependency), config is `wrangler.jsonc`. Do not use the beta `cf` CLI.
- npm only. `.npmrc`: `ignore-scripts=true`, `min-release-age=5` — do not lower or remove either; pin prerelease versions exactly.
- Fixing a vulnerable dependency: prefer `overrides` in `package.json`. Never `npm audit fix --force`. Every override gets a row in README "Dependency overrides".
- TS 7 project refs: `tsconfig.app.json` (app + `.storybook` + `worker-configuration.d.ts`), `tsconfig.worker.json`, `tsconfig.node.json`. After changing `wrangler.jsonc` or `.dev.vars.example`, run `npm run types` and commit `worker-configuration.d.ts`.
- Path aliases live only in `tsconfig*.json` `paths` (`@/*` → `app/*`, `@api/*` → `app/api/*`); Vite reads them via `resolve.tsconfigPaths`.
- Storybook (`npm run storybook`): stories next to components; page stories set `parameters.route` and get MSW handlers from `app/api/mocks/`. MSW worker lives in `.storybook/public/` (regenerate with `npx msw init .storybook/public --no-save`).

COMMANDS:
npm run dev vp dev (Vite + workerd, auth bypassed)
npm run check vp check (format, lint, type-aware lint)
npm test / lint / fmt
npm run typecheck wrangler types --check && tsc -b
npm run build typecheck && vp build → dist/
npm run deploy:production migrate prod D1, vp build, wrangler deploy
npm run dev:mcp | deploy:mcp the MCP Worker in mcp/ (wrangler -c mcp/wrangler.jsonc)
npm run db:generate drizzle-kit → migrations/
npm run db:audit-triggers -- <file> write audit triggers into a custom migration
npm run db:migrate:local | db:migrate:remote
npm run storybook | build-storybook
npm run wiki | wiki:check | wiki:affected

STRUCTURE (group by feature, tests and stories next to code):
worker/<feature>/routes.ts + routes.test.ts mounted in worker/index.ts
app/api/<resource>.api.ts all server state access (see DATA FETCHING)
app/api/mocks/<resource>.mocks.ts MSW handlers for Storybook
app/design/ui/ shadcn/ui primitives (generated, then owned)
app/design/ finance components (Stat, EmptyState, money) and charts/
app/<feature>/... pages, registered in app/router.tsx
worker/rpc/ FinanceRpc entrypoint + self-contained contract.ts for mcp/
mcp/ the MCP Worker maciek-finance-mcp-rice (docs/wiki/platform/mcp.md)

DESIGN SYSTEM:

- Mobile first: the app is a PWA installed on Android and iPhone, and on desktop as well. Base styles target a phone; `md:`/`lg:` breakpoints widen layouts for desktop. Dialogs, bottom sheets and popovers are fine for forms and details to save space. Touch targets ≥ 44 px, no hover-only interactions.
- No dot separators in UI (`·`, `•` or similar glyphs between pieces of information, e.g. "mBank · 14/36 · 7,9%"). They are always a sign of weak UX: propose a better structure instead, such as separate lines, labelled values (a key-value grid), a badge or tag for status or type, or a natural phrase ("rata 14 z 36").

- Add a primitive: `npx shadcn@latest add <name> -y </dev/null` (init is interactive; `components.json` already exists). The CLI may import `cn` from a package named `cn`: rewrite to `@/design/utils.ts` and `npm uninstall cn`. Replace `next-themes` usages; dark mode is the `.dark` class on `<html>` (`app/shell/colorScheme.ts`).
- Compose from `app/design/ui` first, then Tailwind utilities with token classes (`bg-card`, `text-muted-foreground`, `text-income`, `text-expense`, `fill-chart-1`). No raw hex/oklch outside `app/index.css`.
- New tokens: add the variable to `:root` and `.dark`, then map it in `@theme inline`.
- `app/design/**` is dumb: lint forbids `@api/*` and `@tanstack/*` imports there.
- Money: integer minor units everywhere; format at the edge with `formatMoney` / `formatCompactMoney` (`app/design/money.ts`).
- Every component in `app/design/` gets a story.

DATA FETCHING (TanStack Query) — `app/api/` is the ONLY place that talks to the API:

- One file per API resource: `app/api/<resource>.api.ts`. UI imports them via `@api/*`.
- Only `app/api/*.api.ts` imports `api-client.ts`. UI never imports `apiClient`, never builds query keys, never calls `fetch`.
- Each file exports `<resource>Keys` (hierarchical from `all`), `<name>Query(args)` → `queryOptions`, `<name>Mutation()` → `mutationOptions`. Plain functions, not hooks.
- Query/mutation fns use `parseResponse(apiClient...)` from `hono/client`.
- Defaults, invalidation and optimistic updates live in the options factory; mutation side effects use the callback `context.client`.
- UI calls `useQuery(xQuery(args))`, `useSuspenseQuery(...)`, `useMutation(xMutation())`. Route loaders prefetch with `queryClient.ensureQueryData(xQuery(args))`.

RULES:

- Validate every input with zod (`@hono/zod-validator`).
- Scope per-user tables by `c.get("userId")` (IDOR). Never trust client-sent user ids. Finance tables are shared: every write spreads `authoredBy(userId)`; deletes are soft (`deletedBy`).
- Drizzle query builder only; no string-built SQL.
- Mount new authenticated routes AFTER `.use(currentUser)` in `createApi` (`worker/index.ts`); keep the chain for RPC types.
- MCP: `mcp/` reaches the app only through the `FINANCE` binding to `FinanceRpc`; never D1 or the public API. Identity comes from the grant, never from tool input. `worker/rpc/contract.ts` imports nothing and changes additively with a `CONTRACT_VERSION` bump; a new route the MCP needs gets a contract method, an entrypoint method and a `finance_*` tool. Money in tools is integer grosze.
- Remote sessions have no Cloudflare credentials: never run `deploy`, `wrangler secret put` or `kv namespace create`; Michał does Cloudflare account changes.
- Secrets/env-specific values: names in `.dev.vars.example`, set remotely with `wrangler secret put`, local values in `.dev.vars` (gitignored). Never commit them.

<!-- PROJECT:END -->
