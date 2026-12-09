---
covers:
  - app/api/**
---

# Data fetching

The app reads and writes server state only through TanStack Query option factories in `app/api/`.

## Rules

- One file per resource: `app/api/<resource>.api.ts` exports `<resource>Keys`, `<name>Query()` and `<name>Mutation()`.
- Only `*.api.ts` files import `api-client.ts`; UI never builds query keys or calls `fetch`.
- Responses go through `parseResponse` from `hono/client`.
- Storybook mocks every endpoint with MSW in `app/api/mocks/`.

## Code

- `app/api/api-client.ts`: `hc<AppType>` with `fetchThroughAccess`.
- `app/api/mocks/handlers.ts`: all MSW handlers.
