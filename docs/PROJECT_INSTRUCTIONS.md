# InoLead Project Instructions

This file is project-scoped. It is intended for this repository only and should not be treated as global ChatGPT memory.

## Start Here

Before any development work:

1. Read `AGENTS.md`.
2. Read `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`.
3. Read `docs/quality/CURRENT_PROJECT_STATUS.md`, `docs/quality/QUALITY_REPORTS_INDEX.md`, and the latest relevant report under `docs/quality/` or `docs/quality/archive/phase-reports/`.
4. Inspect the current source code before assuming any phase is complete.

## Non-Negotiable Project Rules

- Never rename `WebAdress`.
- Never reset, delete, or destructively migrate SQLite data.
- Use additive and idempotent migrations only.
- Do not inspect, print, summarize, copy, or expose `.env.local` secrets.
- Do not expose tokens/secrets to the frontend.
- Do not add new behavior to `frontend/src/pages/legacy-pages.tsx`.
- No AI on page load.
- No AI on every keystroke.
- No auto-send.
- LinkedIn and WhatsApp are copy-only.
- Gmail and Google Calendar/Meet/Docs/Slides/Drive mutations require explicit confirmation.
- No raw JSON or `[object Object]` in UI.
- Generated content must be reviewable/editable before use.
- Respect `.gitignore`; do not archive local/runtime/generated files.

## Required Commands for Every Implementation Phase

```bash
npm run lint:structure
npm run typecheck
npm run check
npm run build
```

## Required Report

Every phase must create or update a quality report under `docs/quality/` including:

- scope
- files changed
- commands run and results
- manual/visual verification when relevant
- compatibility and safety decisions
- known risks
- deliberately deferred items

## Project-Only Usage

Do not save these instructions to cross-chat memory. Keep them inside the InoLead repository and use them only when working on this codebase.
