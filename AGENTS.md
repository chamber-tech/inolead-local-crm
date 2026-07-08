# InoLead Agent Rules

This repository is the local-first InoLead CRM. Before changing anything, read `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`. Read `docs/quality/CURRENT_PROJECT_STATUS.md`, `docs/quality/QUALITY_REPORTS_INDEX.md`, and the latest relevant report under `docs/quality/` or `docs/quality/archive/phase-reports/`.

Non-negotiable rules:

- Never rename `WebAdress`.
- Never reset, delete, or destructively migrate SQLite data.
- Use additive/idempotent migrations only.
- Do not inspect, print, copy, summarize, or expose `.env.local` secrets.
- Do not expose tokens/secrets to the frontend.
- Do not add new behavior to `frontend/src/pages/legacy-pages.tsx`.
- No AI on page load, no AI on every keystroke, no auto-send.
- LinkedIn/WhatsApp are copy-only.
- Gmail and Google Calendar/Meet/Docs/Slides/Drive mutations require explicit confirmation.
- No raw JSON or `[object Object]` in UI.
- Generated content must be reviewable/editable and should pass the Content Quality Gate where applicable.
- Respect `.gitignore`; never package `.env.local`, SQLite data, `node_modules`, `dist`, `.DS_Store`, `__MACOSX`, uploads, or runtime files in source archives.

Required commands for every implementation phase:

```bash
npm run lint:structure
npm run typecheck
npm run check
npm run build
```

Every phase must create or update a report in `docs/quality/` with changed files, commands, pass/fail results, risks, and deferred work.
