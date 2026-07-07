# InoLead Cleanup Report

Date: 2026-06-27

## What Changed

### Project hygiene

- Expanded `.gitignore` for dependencies, build output, local databases, upload files, TypeScript build metadata, macOS metadata, and environment files.
- The local `node_modules` installation is retained so the running development environment keeps working, but it is excluded from source control and source archives.
- Moved the active local secret file from `.env` to ignored `.env.local`.
- Added `.env.local` loading to backend configuration.
- Added `npm run clean` for generated artifacts.
- Added explicit `npm run clean:local-data` for destructive local database cleanup.
- Added `npm run lint:structure` to verify ignore rules and reject personal hardcoded paths in source.
- Added `typecheck` and `qa` root scripts.

### API safety

- Added `backend/src/schemas.ts` with zod validation for:
  - lead create/update
  - mark replied
  - settings and Google Sheet requests
  - PDF batch directory input
  - meeting creation
  - Gmail send requests
  - lead-based AI requests
- Added a consistent error response for new backend failures:

```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Readable message",
    "details": []
  }
}
```

Existing successful response shapes and endpoint URLs remain unchanged.

### PDF safety

- Added PDF MIME/extension validation.
- Kept the 12 MB upload limit.
- Existing upload cleanup in `finally` blocks remains in place.
- Removed personal hardcoded PDF directories from backend routes.
- PDF batch import now requires either:
  - `PDF_IMPORT_DIRS` in local environment configuration, or
  - a `dirs` array in the request.

### Database safety and performance

- Added `schema_migrations`.
- Added an idempotent migration runner.
- Added non-destructive indexes for:
  - lead status and priority
  - message/follow-up dates
  - email, phone and LinkedIn
  - follow-ups
  - outreach events
  - meetings
- Existing tables and lead data remain compatible.
- No automatic destructive database migration was introduced.

### Documentation

- Added `docs/quality/00_project_audit.md`.
- Added `docs/architecture.md`.
- Added this cleanup report.
- Added `docs/quality/02_quality_checklist.md`.

## Compatibility Decisions

- Google Sheet column spelling `WebAdress` is preserved.
- Existing frontend route URLs and API endpoint URLs are preserved.
- Existing SQLite schema remains readable.
- Existing Google Sheets, OAuth, Calendar, Gmail, PDF, automation, P3, B3, InoFit and outreach flows remain in place.
- The large frontend/backend files were not mechanically split in one risky rewrite. The architecture document defines the extraction sequence for the next phase.

## Remaining Technical Debt

- `frontend/src/main.tsx` still needs staged extraction into app, pages, components, API, hooks, lib, i18n and types.
- `frontend/src/styles.css` still needs staged extraction into design tokens, base, layout, components, pages and print.
- `backend/src/server.ts` should be split into Express routers after endpoint smoke tests are automated.
- `backend/src/google.ts` should be split by OAuth, Sheets, Calendar and Gmail.
- `backend/src/ai.ts` should be split into client, prompt, JSON repair and workflow services.
- `backend/src/leads.ts` should be split into repository, lifecycle, duplicate and dashboard services.
- Integration smoke tests currently require configured local credentials and therefore remain manual.

## How To Run

```bash
npm install
npm run dev
```

Frontend: `http://127.0.0.1:5173`

Backend health: `http://127.0.0.1:4100/api/health`

## Verification

### Google Sheets

1. Open Settings.
2. Confirm OAuth status is connected.
3. Test the configured spreadsheet and tab.
4. Pull data.
5. Edit one local lead.
6. Push changes.
7. Confirm `WebAdress` remains the sixth sheet column.

### Lead Automation

1. Upload a valid PDF.
2. Confirm duplicate detection runs before AI generation.
3. Review P3.
4. Build B3.
5. Build InoFit/outreach.
6. Save and confirm the lead appears in All Leads.

### Calendar

1. Test Calendar in Settings.
2. Open Meetings.
3. Create a meeting.
4. Confirm the local record and Google event/Meet link.

## Security Warnings

- `.env` must never be shared.
- `.env.local` is local-only and ignored.
- SQLite files may contain personal lead/contact information and Google OAuth tokens.
- If the previous archive was shared externally, rotate:
  - Google OAuth client secret
  - Gemini API key
  - Google Cloud / Vertex related credentials
- Do not upload SQLite databases or extracted lead PDFs to public source control.
