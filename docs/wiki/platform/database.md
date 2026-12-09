---
covers:
  - worker/db/**
  - migrations/**
  - drizzle.config.ts
  - worker/test/**
---

# Database

D1 holds all data; Drizzle defines the schema and builds every query.

## Audit log

SQLite triggers write `audit_log`; application code never inserts into it. Each insert and update of an audited table stores the whole row before and after as JSON, the author from `updated_by`, and `delete` when `deleted_at` gets set. `audit_log` rejects updates and deletes. D1 has no session variables, so the author travels in the row.

## Rules

- Schema changes go through `npm run db:generate`; never edit a generated migration that has shipped.
- Tests apply every migration before running (`worker/db/apply-migrations.setup.ts`).
- Every write to a finance table spreads `authoredBy(userId)` (or `deletedBy(userId)`); the triggers reject an update without a new `updated_at`.
- Finance tables are soft-deleted through `deleted_at`; a hard `DELETE` aborts.
- After changing an audited table's columns, add a custom migration (`npx drizzle-kit generate --custom --name audit_triggers`) and fill it with `npm run db:audit-triggers -- migrations/<file>.sql`; a test fails while installed triggers differ from the schema.

## Code

- `worker/db/schema.ts`: tables.
- `worker/db/client.ts`: `createDb`.
- `worker/db/audit.ts`: `authoredBy`, `deletedBy`.
- `worker/db/audit-triggers.ts`: generates the triggers from `auditedTables`; `scripts/audit-triggers.ts` writes them into a migration.
