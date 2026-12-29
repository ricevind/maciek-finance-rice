---
covers:
  - worker/index.ts
  - app/main.tsx
  - app/router.tsx
  - wrangler.jsonc
  - index.html
  - worker/health/**
  - public/**
---

# Architecture

One Cloudflare Worker serves a React SPA and its API. Cloudflare Access signs people in before any request reaches it.

## Request path

```
browser ─► Cloudflare Access ─► Worker "maciek-finance-rice"
                                 ├─ /api/*   ─► Hono app (run_worker_first)
                                 └─ else     ─► static assets, SPA fallback to index.html
```

## Worker

- `worker/index.ts` builds the Hono chain: `csrf`, `/api/health`, then `accessAuth` and `currentUser`, then feature routes. `AppType` types the app's client.
- `worker/<feature>/routes.ts` holds a feature's routes, tests next to them.
- `createApi(auth)` builds that chain for both doors: `accessAuth` for the browser, the caller's identity for `FinanceRpc`.

## MCP

A second Worker, `maciek-finance-mcp-rice` in `mcp/`, serves MCP clients and calls the app through the `FinanceRpc` service binding: [MCP server](platform/mcp.md).

## App

- `app/main.tsx` mounts TanStack Query and the router; `app/router.tsx` declares every route in code.
- `app/api/<resource>.api.ts` is the only code that talks to the API.
- `app/design/` holds the component library: [Design system](design/components.md).
- Finance screens and their API: [Finance screens](finance/screens.md), [Finance API](finance/api.md).

## PWA

- `public/manifest.webmanifest` and `public/icons/` make the app installable on Android, iPhone and desktop (`display: standalone`).
- `public/sw.js` caches the app shell; navigations and `GET /api/*` are network first and fall back to the last response, so recent screens show read-only offline. Redirects (an expired Access session) are never cached.
- The service worker registers only in production builds (`app/main.tsx`).
