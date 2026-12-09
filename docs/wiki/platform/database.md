---
covers:
  - worker/db/**
  - migrations/**
  - drizzle.config.ts
  - worker/test/**
---

# Database

D1 holds all data; Drizzle defines the schema and builds every query.

## Rules

- Schema changes go through `npm run db:generate`; never edit a generated migration that has shipped.
- Tests apply every migration before running (`worker/db/apply-migrations.setup.ts`).

## Code

- `worker/db/schema.ts`: tables.
- `worker/db/client.ts`: `createDb`.
