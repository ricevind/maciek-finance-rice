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
- Layouts are mobile first: base styles target a phone, breakpoints (`md:`, `lg:`) widen them for desktop.
- Dialogs, bottom sheets and popovers hold forms and details to save space on small screens.
- Touch targets are at least 44 px (`Button` sizes `touch`, `touch-lg`, `icon-touch`); nothing depends on hover.
- The bottom bar and sheets pad for `env(safe-area-inset-*)`.
- No dot separators (`·`, `•`) between pieces of information: use separate lines, labelled values, a badge or tag, or a natural phrase instead.
- Dark mode is the `.dark` class on `<html>`, following the system setting.

## Code

- `app/design/ui/`: shadcn/ui on Base UI.
- `app/design/charts/`: `LineChart`, `BarChart`, `DonutChart`, `Sparkline`.
- `app/design/Stat.tsx`, `app/design/EmptyState.tsx`, `app/design/money.ts` (`formatMoney`, `parseMoney`).
- `app/design/StatusBadge.tsx`, `LabeledValues.tsx`, `Meter.tsx` (`StackedBar`, `ProgressBar`), `Choice.tsx` (`SegmentedControl`, `ChipGroup`), `Combobox.tsx`, `Field.tsx` (`TextField`, `MoneyField`).
- `app/shell/AppLayout.tsx`: bottom tab bar with the central **+** on a phone, sidebar from `lg:`; `ResponsiveSheet.tsx`, `PageHeader.tsx`.
