# Review

What reviewers check beyond the `## Rules` of the pages covering a diff. The choices behind these checks are in [facts.md](facts.md).

## Severity

Important: breaks behavior, leaks data, or breaks a rule on a covering page. Everything else is Minor.

## Always check

- Auth: every route after `/api/health` passes the Access token check; the dev bypass stays behind `import.meta.env.DEV`.
- Scoping: per-user tables (`users`, `user_identities`) filter by `c.var.userId`, never by a user id the client sends. Finance tables are shared; every write to them carries `authoredBy(c.var.userId)`.
- Validation: every param and JSON body goes through zod via `@hono/zod-validator`.
- SQL: Drizzle's query builder only, no string-built SQL.
- Money: integer minor units end to end; formatting only at the UI edge.
- Data fetching: only `app/api/<resource>.api.ts` talks to the API; UI never imports `apiClient`, builds query keys or calls `fetch`.
- Design: `app/design/` imports no `@api/*` or TanStack; colours come from tokens, never raw hex.
- Secrets: no secret values in code, tests or logs; names go in `.dev.vars.example`.
- Dependencies: `.npmrc` keeps `ignore-scripts=true` and `min-release-age=5`; every override has a README row.
