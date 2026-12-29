# Finance MCP (maciek-finance-mcp-rice)

Status: approved

Michał wants Claude (and other MCP clients) to read and enter company finance data as the signed-in person, the same way `mcp-rice` does for gym-rice. This adds a dedicated remote MCP server, `maciek-finance-mcp-rice`, as a second Worker in this repo (folder `mcp/`), and an RPC entrypoint in the app Worker for it to call.

```
MCP client ──OAuth 2.1──► maciek-finance-mcp-rice Worker ──service binding (RPC)──► maciek-finance-rice Worker ──► D1
                 │ /authorize, /callback
                 ▼
      Cloudflare Access (same login and policy as maciek-finance-rice)
```

## Why a separate server, not a module in mcp-rice

- Different people: finance data is shared by everyone in the finance Access policy (Maciek and others), gym data is Michał's own. One server would put both behind one consent screen and one Access policy.
- Different lifecycle: the finance API is still moving (liabilities rework), so its contract bumps should not touch the gym server.
- The code is copied from mcp-rice almost as is (OAuth provider, Access for SaaS sign-in, app module, contract envelope), so the cost of a second Worker is small.

## Why in this repo (Michał, 2026-12-09)

Unlike gym-rice and mcp-rice, the MCP Worker lives in `mcp/` here. The contract is imported directly from `worker/rpc/contract.ts`, so there is no copied file and no sync check: a change to the API, the contract and the tools lands in one PR, and typecheck fails when they disagree.

## Goals

### App Worker: `FinanceRpc` entrypoint

- `worker/rpc/contract.ts`: self-contained types (`RpcIdentity`, `RpcResult<T>` envelope `{ ok, data } | { ok, status, error }`, inputs and outputs per method), `CONTRACT_VERSION`, changed additively only (the two Workers deploy separately, so the app ships first). `mcp/` imports it directly.
- `worker/rpc/entrypoint.ts`: `class FinanceRpc extends WorkerEntrypoint<Env>`, exported from the Worker. Each method runs the same Hono `/api` app in-process through `hc<AppType>`, with a middleware that sets the caller's identity instead of verifying the Access JWT (only Workers in the same Cloudflare account can bind to a named entrypoint). `currentUser`, validation, `authoredBy(userId)` and the audit triggers stay exactly as for the SPA, so **every change made through MCP carries its author** in `updated_by` and in `audit_log`.
- The public `/api` keeps verifying `Cf-Access-Jwt-Assertion`; nothing about the SPA changes.
- Methods (v1, mapping 1:1 to existing routes):

| Method                                                                     | Route                                        |
| -------------------------------------------------------------------------- | -------------------------------------------- |
| `contractVersion`                                                          |                                              |
| `getMe`                                                                    | `GET /api/me`                                |
| `getDashboard(month?)`                                                     | `GET /api/dashboard`                         |
| `listCounterparties`                                                       | `GET /api/counterparties`                    |
| `listInvoices(filter?, q?)`, `getInvoice(id)`                              | `GET /api/invoices`, `/:id`                  |
| `createInvoice(input)`, `markInvoicePaid(id, paidOn)`                      | `POST /api/invoices`, `POST /:id/pay`        |
| `listExpenses(month?)`, `getExpense(id)`                                   | `GET /api/expenses`, `/:id`                  |
| `createExpense(input)`, `markExpensePaid(id, paidOn)`                      | `POST /api/expenses`, `POST /:id/pay`        |
| `listExpenseCategories`, `createExpenseCategory(name)`                     | `/api/expense-categories`                    |
| `listLiabilities`, `getLiability(id)`                                      | `GET /api/liabilities`, `/:id`               |
| `createLiability(input)`, `setSchedule(id, installments)`                  | `POST /api/liabilities`, `PUT /:id/schedule` |
| `addLiabilityPayment`, `confirmLiabilityPayment`, `cancelLiabilityPayment` | `/api/liabilities/:id/payments...`           |
| `saveNote(target, body)`, `getNoteHistory(id)`                             | `PUT /api/notes`, `GET /:id/history`         |

Liabilities methods follow the [simpler liabilities](2026-12-09-simpler-liabilities.md) API (no interest, buffer pot): also `addBufferWithdrawal` and `cancelBufferWithdrawal` (`/api/liabilities/:id/buffer-withdrawals...`), with tools `finance_add_buffer_withdrawal` and `finance_cancel_buffer_withdrawal`.

### New Worker: `mcp/` (`maciek-finance-mcp-rice`)

Same shape as `mcp-rice`, as its own Worker with its own `mcp/wrangler.jsonc` (name `maciek-finance-mcp-rice`), `package.json` scripts and tsconfig, sharing the root `node_modules` and the Vite+ toolchain where it fits:

- Cloudflare Worker, stateless MCP over Streamable HTTP at `/mcp` (`createMcpHandler` from `agents/mcp/server`, `McpServer` from `@modelcontextprotocol/server`).
- `@cloudflare/workers-oauth-provider` as the OAuth server for clients (`/register`, `/authorize`, `/token`); sign-in goes upstream to a new Cloudflare Access for SaaS (OIDC) app. The ID token is verified (JWKS, `iss`, `aud`); the grant keeps only `sub`, `email`, `name` and scopes.
- `FINANCE` service binding to `maciek-finance-rice`, entrypoint `FinanceRpc`. Every call passes `{ sub, email }` from the grant; tools never take a user id or email as input.
- Refuses an app whose `contractVersion()` is older than the one it was built with, checks every envelope, returns the app's 4xx message as a tool error and an outage as a short message.
- Scopes `finance:read` and `finance:write`. Write tools register only when `finance:write` was granted.
- Tools are `finance_<verb>_<thing>`: read tools carry `readOnlyHint`; `finance_cancel_liability_payment` is marked destructive and asks the agent to confirm with the person.

| Tool                                                                                                     | Scope |
| -------------------------------------------------------------------------------------------------------- | ----- |
| `finance_get_me`, `finance_get_dashboard`                                                                | read  |
| `finance_list_counterparties`                                                                            | read  |
| `finance_list_invoices`, `finance_get_invoice`                                                           | read  |
| `finance_list_expenses`, `finance_get_expense`, `finance_list_expense_categories`                        | read  |
| `finance_list_liabilities`, `finance_get_liability`                                                      | read  |
| `finance_get_note_history`                                                                               | read  |
| `finance_create_invoice`, `finance_mark_invoice_paid`                                                    | write |
| `finance_create_expense`, `finance_mark_expense_paid`, `finance_create_expense_category`                 | write |
| `finance_create_liability`, `finance_set_liability_schedule`                                             | write |
| `finance_add_liability_payment`, `finance_confirm_liability_payment`, `finance_cancel_liability_payment` | write |
| `finance_save_note`                                                                                      | write |

- Money in tools: integer grosze, as in the API and the repo's money rule (no lossy conversion); every tool description and the server instructions say so (1 250,00 zł is 125000).
- Tests: Vitest with a fake `FINANCE` binding, run by `vp test` with the rest; lint and format by `vp check`; the pre-commit hook covers it. Wiki: a `docs/wiki/platform/mcp.md` page.

## Setup (Michał, in Cloudflare)

Remote sessions have no Cloudflare credentials; this part is done by hand, once:

1. Deploy maciek-finance-rice with `FinanceRpc` first (the binding points at it).
2. Zero Trust → Access → Applications → SaaS → OIDC, name `maciek-finance-mcp-rice`, redirect `https://maciek-finance-mcp-rice.ricevind.workers.dev/callback`, policy: the same people as the maciek-finance-rice Access app.
3. `npx wrangler kv namespace create OAUTH_KV`, id into `wrangler.jsonc`.
4. Secrets: `ACCESS_CLIENT_ID`, `ACCESS_CLIENT_SECRET`, `ACCESS_AUTHORIZATION_URL`, `ACCESS_TOKEN_URL`, `ACCESS_JWKS_URL`, `ACCESS_ISSUER`, `COOKIE_ENCRYPTION_KEY`.
5. `npm run deploy:mcp` (wrangler deploy -c mcp/wrangler.jsonc), then in Claude: Settings → Connectors → Add custom connector → `https://maciek-finance-mcp-rice.ricevind.workers.dev/mcp`.

## Non-goals (v1)

- Editing or deleting invoices and expenses (the API has no such routes yet).
- Attachments (R2 originals) and importing invoices from e-mail; these come later as `finance_import_*` tools.
- Reading the audit log beyond a note's history.

## Decisions

- Money format: integer grosze in tools (assumed; Michał may revisit).
- Identity: if the Access OIDC app gives a different `sub` than the app's Access login, `currentUser` answers 409 "Account conflict" (an email is never auto-linked). Check on the first sign-in with `finance_get_me`; on a conflict, link the second identity once in `user_identities` by hand, as gym-rice does.
- `finance_set_liability_schedule` and `finance_save_note` (an empty body deletes) are marked destructive, as are the cancel tools.
