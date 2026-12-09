# Knowledge base

What Maciek Finance is and how it works, as it is now. History lives in git.

## Layout

```
docs/
  wiki/
    vision.md         what Maciek Finance is and isn't            ┐
    personas.md       who uses it                           │ always in context
    architecture.md   how the system fits together          │
    facts.md          technical choices in force            │
    glossary.md       terms used across topics              │
    <topic>/                                                │
      glossary.md     the topic's terms, linked to pages    ┘
      <page>.md       one subject: what it does, rules, code   read on demand
  index/              generated, mirrors app/ and worker/
```

Topics: `platform`, `design`, `finance`.

## Pages

```md
---
covers:
  - app/sessions/useSessionTimer.ts
---

# Timers

What it does, for the person using the app, in a few sentences.

## Rules

## Code
```

- `covers` lists the files and globs the page describes. The index is built from it.
- One page per subject. A topic with one subject has one page.
- **Rules**: constraints, one fact per line. Add a reason clause only where the rule looks wrong without it.
- **Code**: key files, data and flows. Point to code; don't restate it.

## Glossaries

- One line per term: `- **UI name** · `code name` — definition. [→](page.md#anchor)`. Give the code name where one exists.
- At most 160 characters per line. Detail belongs on the page.
- A term lives in the topic that owns its data; other pages link to it.
- Every page is linked from at least one term.

## facts.md

One line per choice: what it is and, where it matters, what it is not.

```md
- **Routing:** TanStack Router with code-based routes. Not file-based.
```

## Scripts

- `npm run wiki` regenerates `docs/index/`. Run it after changing a page's `covers`, a glossary or the files in `app/` and `worker/`; commit the result.
- `npm run wiki:check` runs in the pre-commit hook and fails on anything this file rules out that a script can see.
- `npm run wiki:affected [files]` lists the pages to update for a change.

## Style

- Present tense, statements of fact. Describe what is.
- No history or narration: no "decided", "previously", "used to", "no longer", "was changed", "going forward", no dates.
- Use the glossary's words.
- Root files stay short: they are always in context.
