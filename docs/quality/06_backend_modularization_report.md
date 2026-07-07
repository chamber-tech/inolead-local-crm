# Phase 3 - Backend Modularization Report

Date: 2026-06-27

## Entry Points

- `server.ts` performs migration, ensures the upload directory, and starts HTTP only.
- `app.ts` configures JSON/CORS middleware, mounts routers, and installs the API error handler.

## Routes

Routes are separated into health, dashboard, settings, leads, follow-ups, PDF, automation, Google, meetings, and sync modules. Existing `/api/...` URLs and response shapes are preserved.

## Services

- Lead orchestration, lifecycle, duplicate detection, and PDF upload have service boundaries.
- AI implementation moved to `services/ai/core.ts`; `aiClient.ts` is the stable application-facing facade.
- Google implementation moved to `services/google/core.ts` with separate Auth, Sheets, Calendar, and Gmail service facades.
- Settings and sync-log repository boundaries were introduced.
- Shared async-route and API-error utilities remove repeated Express plumbing.

## Data Safety

- No schema was removed and no destructive migration was added.
- Existing database paths and records are preserved.
- Google tokens remain backend-only.
- Sheet spelling `WebAdress` is unchanged.

## Verification

- `npm run lint:structure`: Pass
- `npm run typecheck`: Pass
- `npm run build`: Pass

## Deliberately Deferred

Phase 4 account/company tables, company-level B3, scoped InoFit, opportunities, and data migration were not implemented. The current lead-level persistence model remains compatible until that phase begins.
