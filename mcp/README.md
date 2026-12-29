# maciek-finance-mcp-rice

The finance MCP server: lets Claude and other MCP clients read and enter Maciek Finance data as the signed-in person. How it works and its rules: [docs/wiki/platform/mcp.md](../docs/wiki/platform/mcp.md).

## Setup (once, in Cloudflare)

Done once by Michał in Cloudflare; remote sessions have no Cloudflare credentials.

1. Deploy the app with `FinanceRpc` first (`npm run deploy:production`).
2. Zero Trust → Access → Applications → Add an application → SaaS → OIDC. Name `maciek-finance-mcp-rice`, redirect URL `https://maciek-finance-mcp-rice.ricevind.workers.dev/callback` (and `http://localhost:8788/callback` for local dev), policy: the same people as the maciek-finance-rice Access app. Copy the client id and secret, the authorization, token and key (JWKS) endpoints and the issuer.
3. `npx wrangler kv namespace create OAUTH_KV -c mcp/wrangler.jsonc`; put the id in `mcp/wrangler.jsonc`.
4. For each of `ACCESS_CLIENT_ID`, `ACCESS_CLIENT_SECRET`, `ACCESS_AUTHORIZATION_URL`, `ACCESS_TOKEN_URL`, `ACCESS_JWKS_URL`, `ACCESS_ISSUER`, `COOKIE_ENCRYPTION_KEY` (`openssl rand -hex 32`): `npx wrangler secret put <NAME> -c mcp/wrangler.jsonc`.
5. `npm run deploy:mcp`.
6. In Claude: Settings → Connectors → Add custom connector → `https://maciek-finance-mcp-rice.ricevind.workers.dev/mcp`, then sign in. `finance_get_me` shows the signed-in email.

A 409 "Account conflict" on the first call means the Access OIDC app gave a different `sub` than the app's Access login: link the second identity once in `user_identities`.

## Commands

Run from the repo root:

```
npm run dev:mcp      wrangler dev on :8788 (needs mcp/.dev.vars, see mcp/.dev.vars.example)
npm run deploy:mcp   wrangler deploy -c mcp/wrangler.jsonc
npm run types        also regenerates mcp/worker-configuration.d.ts
npm test             runs mcp/src/**/*.test.ts with the rest
```

## Credits

`src/auth/oauth-utils.ts` and parts of `src/auth/access-handler.ts` are adapted from Cloudflare's [remote-mcp-cf-access](https://github.com/cloudflare/ai/tree/main/demos/remote-mcp-cf-access) demo, MIT License, Copyright (c) 2025 Cloudflare, Inc.
