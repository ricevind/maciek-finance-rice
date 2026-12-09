---
covers:
  - app/design/**
  - app/index.css
  - app/shell/**
  - .storybook/**
---

# Components

The look of the app: tokens in `app/index.css`, shadcn/ui primitives, finance components and charts, each with a story.

## Charts

- d3 computes scales and paths; React renders the SVG.
- Every chart takes a `label` for its `aria-label`.

## Rules

- Add primitives with `npx shadcn@latest add <name>`; they land in `app/design/ui/`. Fix their imports to `@/design/utils.ts` if the CLI writes `cn`.
- `app/design/` never imports `@api/*` or TanStack (lint enforced).
- Colours come from tokens (`bg-card`, `text-income`, `var(--chart-1)`); no raw hex.
- Money is formatted with `formatMoney` from integer minor units.
- Dark mode is the `.dark` class on `<html>`, following the system setting.

## Code

- `app/design/ui/`: shadcn/ui on Base UI.
- `app/design/charts/`: `LineChart`, `BarChart`, `DonutChart`, `Sparkline`.
- `app/design/Stat.tsx`, `app/design/EmptyState.tsx`, `app/design/money.ts`.
