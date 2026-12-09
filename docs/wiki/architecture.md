---
covers:
  - worker/index.ts
  - app/main.tsx
  - app/router.tsx
  - wrangler.jsonc
  - index.html
  - worker/health/**
  - app/dashboard/**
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

## App

- `app/main.tsx` mounts TanStack Query and the router; `app/router.tsx` declares every route in code.
- `app/api/<resource>.api.ts` is the only code that talks to the API.
- `app/design/` holds the component library: [Design system](design/components.md).
