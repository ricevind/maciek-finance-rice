---
covers:
  - worker/rpc/**
  - mcp/**
---

# MCP server

Claude and other MCP clients read and enter finance data as the signed-in person through the Worker `maciek-finance-mcp-rice` in `mcp/`. It reaches the app only through the `FinanceRpc` entrypoint, which runs the same `/api` as the SPA, so every change keeps its author in the [audit log](database.md#audit-log).

```
MCP client ──OAuth 2.1──► maciek-finance-mcp-rice ──service binding FINANCE──► FinanceRpc ──► /api in-process ──► D1
                 │ /authorize, /callback
                 ▼
     Cloudflare Access for SaaS (OIDC), same people as the app's Access policy
```

## Rules

- The MCP Worker never touches D1 or the public `/api`: only the `FINANCE` binding.
- Every RPC call carries `{ sub, email }` from the grant. Tools never take a user id or email as input.
- `FinanceRpc` trusts the caller's identity because only Workers in the same Cloudflare account can bind to a named entrypoint. The public `/api` keeps verifying the Access JWT.
- `worker/rpc/contract.ts` imports nothing. Change it additively and bump `CONTRACT_VERSION`; deploy the app before the MCP Worker, which refuses an older contract.
- `entrypoint.ts` types each method by the route's own response, so `npm run typecheck` fails when the API and the contract disagree.
- Every answer is checked against the `{ ok, data } | { ok, status, error }` envelope. A tool returns the app's 4xx message as an error and an outage as a short message.
- Scopes `finance:read` and `finance:write`; write tools register only with `finance:write`. A client that asks for no scopes gets both.
- Tools are `finance_<verb>_<thing>`. Read tools carry `readOnlyHint`; tools that remove or cancel something are marked destructive and ask the agent to confirm with the person.
- Money in tools is integer grosze, as in the API.
- Liabilities are never expenses: the tools say so, as the dashboard keeps them apart.

## Code

- `worker/rpc/contract.ts`: types, `CONTRACT_VERSION`, `FinanceRpcContract`.
- `worker/rpc/entrypoint.ts`: `FinanceRpc`, run through `createApi(callerIdentity)` from `worker/index.ts`.
- `mcp/src/index.ts`: `OAuthProvider` with the MCP handler at `/mcp`.
- `mcp/src/auth/`: Access for SaaS sign-in, consent screen, scopes. `oauth-utils.ts` is adapted from Cloudflare's remote-mcp-cf-access demo (MIT).
- `mcp/src/finance/client.ts`: the binding with identity, version and envelope checks.
- `mcp/src/finance/tools.ts`: every tool; `testing.ts` fakes the binding and the server.
- `mcp/README.md`: one-time Cloudflare setup and connecting Claude.
- Local run: `cp mcp/.dev.vars.example mcp/.dev.vars`, fill in the Access values, `npm run dev:mcp` (port 8788). The `FINANCE` binding needs the app running under `wrangler dev` too.
