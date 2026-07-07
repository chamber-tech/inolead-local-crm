# InoLead Project Audit

Date: 2026-06-27

## Scope

This audit covers the current local-first InoLead CRM source tree before the next UI/UX redesign phase. The goal is to reduce project weight, improve safety, and prepare the codebase for incremental refactoring without breaking the existing CRM workflow.

## High-Risk Areas

- `frontend/src/main.tsx` is a very large file containing app routing, pages, UI components, API calls, i18n copy, report parsing, lead lifecycle helpers, and export utilities.
- `frontend/src/styles.css` contains global tokens, layout, page styles, print styles, and component styles in one file.
- `backend/src/server.ts` mixes Express setup, middleware, upload handling, route definitions, AI orchestration, Google routes, lead mutations, and error handling.
- `backend/src/google.ts` combines OAuth, token storage, Google Sheets, Calendar, Meet, Gmail, and sheet field mapping.
- `backend/src/ai.ts` combines model/client setup, prompt construction, JSON extraction/repair, retry behavior, and multiple AI workflows.
- `backend/src/leads.ts` combines repository access, duplicate detection, lifecycle logic, dashboard aggregation, follow-up logic, and generated-message persistence.
- Local runtime files are present in the project tree: `node_modules/`, `frontend/dist/`, `backend/dist/`, SQLite databases, `.env`, `.DS_Store`, and `frontend/tsconfig.tsbuildinfo`.
- Hardcoded local PDF folders were found in backend routes: `/Users/hamidrezaamirivahid/Desktop/lin` and `/Users/hamidrezaamirivahid/Desktop/lin2`.
- API routes currently accept several raw `req.body` payloads without schema validation.
- Error responses are inconsistent. Some routes return `{ error: string }`, while others return successful raw data.

## Files To Refactor Incrementally

- Frontend:
  - `frontend/src/main.tsx`
  - `frontend/src/styles.css`
- Backend:
  - `backend/src/server.ts`
  - `backend/src/db.ts`
  - `backend/src/google.ts`
  - `backend/src/ai.ts`
  - `backend/src/leads.ts`
  - `backend/src/pdfBatch.ts`

## Files / Folders To Remove From Version Control

- `node_modules/`
- `dist/`
- `frontend/dist/`
- `backend/dist/`
- `.DS_Store`
- `__MACOSX/`
- `frontend/tsconfig.tsbuildinfo`
- `.env`
- `backend/data/*.sqlite`
- `backend/data/*.sqlite-shm`
- `backend/data/*.sqlite-wal`
- `data/*.sqlite`
- `data/*.sqlite-shm`
- `data/*.sqlite-wal`
- `backend/uploads/`

## Compatibility Risks

- Google Sheets must preserve the existing `WebAdress` column spelling.
- Existing SQLite schema and current local data must remain readable.
- Existing frontend endpoint URLs must remain valid.
- Google OAuth, Sheets, Calendar, Gmail, PDF import, P3, B3, InoFit, and outreach flows must continue to work.
- Refactoring `main.tsx`, `server.ts`, `google.ts`, and `ai.ts` in one large change would be risky. These should be split gradually after quality gates are in place.

## Immediate Safe Cleanup Targets

- Expand `.gitignore` so local/runtime/generated files stay out of future archives.
- Add a clean script for generated/runtime artifacts.
- Remove hardcoded PDF import directories and move them to configuration.
- Add safe PDF upload validation and guaranteed temp cleanup.
- Add zod schemas for high-use request bodies.
- Add consistent API error helpers while preserving existing success payload compatibility.
- Add migration bookkeeping and indexes without deleting user data.
- Add quality reports and a verification checklist.
