# Phase 0 - Cleanup Verification Report

Date: 2026-06-27

## Commands

| Check | Result |
|---|---|
| `npm install` | Pass |
| `npm run lint:structure` | Pass |
| `npm run typecheck` | Pass |
| `npm run check` | Pass |
| `npm run build` | Pass |
| `npm run clean` | Pass; generated output removed, SQLite preserved |

## Repository Safety

- `.env`, `.env.local`, local variants, SQLite/WAL/SHM files, uploads, `dist`, `node_modules`, `.DS_Store`, and `__MACOSX` are ignored.
- Runtime secrets remain backend-only. No credential or token is added to frontend code.
- Personal `/Users/.../Desktop/lin*` import paths are absent from source. PDF batch roots use `PDF_IMPORT_DIRS` or the request.
- The local SQLite database was not reset or modified destructively.
- `WebAdress` remains in `SHEET_COLUMNS`; Google Sheet compatibility is unchanged.

## Runtime Baseline

- Backend and frontend build successfully.
- Route registration includes health, dashboard, leads, PDF, P3/B3/InoFit automation, follow-up, Google Sheets, Calendar, Gmail, settings, and sync logs.
- The desktop-managed development processes own ports 4100 and 5173. Static checks and builds passed against the refactored source.
- Direct browser automation was unavailable during final visual verification because the in-app browser control connection timed out. No external send/push/generation action was triggered merely for verification.

## External Integration Risk

Google Sheets pull/push, Calendar creation, Gmail send, and live Vertex generation require valid OAuth/ADC state and can create external side effects. Their endpoint URLs and implementations are preserved, but live mutation tests were intentionally not executed. Read-only status/test controls remain available in Settings.

## Fixes Applied

- Added architecture-entrypoint checks to `lint:structure`.
- Retained local data during clean.
- Preserved all integration routes while extracting them in Phase 3.

## Remaining Risk

- OAuth/ADC expiry and provider quotas remain environmental failure modes.
- A manual smoke test of the visible browser and configured Google account is recommended after the desktop dev process reloads.
