# Phase 18 Report — Ask InoLead, Global Search & Notification Center

Date: 2026-07-01

## Scope

Implemented Phase 18 only: Global Search, Ask InoLead, and Notification Center.

This phase did not redesign Dashboard, All Leads, Lead Profile, Company Profile, Lead Automation, Meetings, Proposal Studio, Settings, or legacy pages. It did not modify Google integrations, rename `WebAdress`, reset SQLite data, send email, create Google events/files, or run AI generation on page load.

## Source-Truth Preflight Result

Read before editing:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/20_settings_sync_logs_integration_health_report.md`
- Phase 18 prompt attachment

`docs/PROJECT_INSTRUCTIONS.md` was missing in earlier phase context but now exists in the repository. It was restored from the provided project documentation folder so future phases have a stable repo-local instruction file.

## Files Inspected

- `frontend/src/components/layout/AppShell.tsx`
- `frontend/src/components/layout/CommandBar.tsx`
- `frontend/src/app/App.tsx`
- `frontend/src/styles/index.css`
- `frontend/src/api/*`
- `frontend/src/types/*`
- `backend/src/app.ts`
- `backend/src/db.ts`
- `backend/src/routes/*`
- `backend/src/services/systemHealth.service.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/meetingLifecycle.service.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/db/repositories/*`
- Existing quality reports through Phase 17

## Files Changed

- `docs/PROJECT_INSTRUCTIONS.md`
- `backend/src/app.ts`
- `backend/src/db.ts`
- `backend/src/db/notificationStatesMigration.ts`
- `backend/src/db/repositories/notificationStates.repo.ts`
- `backend/src/routes/ask.routes.ts`
- `backend/src/routes/notifications.routes.ts`
- `backend/src/routes/search.routes.ts`
- `backend/src/schemas/command.schemas.ts`
- `backend/src/services/askInoLead.service.ts`
- `backend/src/services/globalSearch.service.ts`
- `backend/src/services/notificationCenter.service.ts`
- `frontend/src/api/command.api.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/components/layout/AppShell.tsx`
- `frontend/src/components/layout/CommandBar.tsx`
- `frontend/src/components/command/AskInoLeadAnswer.tsx`
- `frontend/src/components/command/AskInoLeadPanel.tsx`
- `frontend/src/components/command/AskSuggestions.tsx`
- `frontend/src/components/command/GlobalCommandPalette.tsx`
- `frontend/src/components/command/GlobalSearchResults.tsx`
- `frontend/src/components/command/NotificationCenter.tsx`
- `frontend/src/components/command/NotificationFilters.tsx`
- `frontend/src/components/command/NotificationItem.tsx`
- `frontend/src/components/command/index.ts`
- `frontend/src/styles/command-center.css`
- `frontend/src/styles/index.css`
- `frontend/src/types/command.ts`
- `docs/quality/21_ask_search_notifications_report.md`

## Backend / API Changes

Added command-center routes:

- `GET /api/search/global?q=...`
- `GET /api/search/suggestions`
- `POST /api/ask/query`
- `GET /api/notifications`
- `POST /api/notifications/:key/read`
- `POST /api/notifications/:key/dismiss`
- `POST /api/notifications/:key/snooze`

Added an idempotent migration:

- `notification_states`
- `idx_notification_states_key_status`
- `idx_notification_states_entity`

The table stores notification lifecycle state only. Notifications themselves remain derived from current CRM, automation, integration, meeting, proposal, and audit data.

## Global Search

Global Search is deterministic and local-data-only. It does not call AI while typing.

Search result groups include:

- leads
- companies
- conversations
- meetings
- proposals / artifacts
- decision briefs
- audit findings
- automation / sync / export logs
- settings / integrations

Result previews sanitize raw errors where possible, including JSON error payloads such as Google `invalid_grant` messages. Source-evidence local file paths are not exposed in search results.

## Ask InoLead

Ask InoLead now supports deterministic CRM answers for questions about:

- follow-ups due
- waiting replies
- received replies
- meetings
- proposal / presentation artifacts
- missing P3 / B3 intelligence
- automation failures
- integration health
- audit risks
- today / now context
- fallback global search summaries

The Ask endpoint accepts an optional AI synthesis mode, but this phase keeps it gated and non-executing. Responses clearly return `ai_used: false` unless a future explicit AI flow is implemented.

No Ask action sends messages, creates Google files/events, deletes records, or mutates CRM state.

## Notification Center

Notification Center derives notifications from existing data:

- follow-ups due
- replies received
- meetings today/upcoming
- proposal and presentation draft events
- missing P3 / B3 intelligence
- automation failures
- content quality or audit findings
- integration health issues from Phase 17 system health

Supported lifecycle actions:

- read
- dismiss
- snooze

These actions update only the additive `notification_states` table.

## Frontend / UI Changes

The existing command bar now includes:

- global search modal
- Ask InoLead drawer
- notification drawer
- notification badge
- keyboard `/` search shortcut
- safe command actions for opening records/pages and copying summaries

UI rendering avoids raw JSON and `[object Object]`. Optional missing data is rendered as compact labels or readable empty states.

## Safety / Compatibility Decisions

- No Google integration behavior was changed.
- No Google mutation is triggered from search, Ask, or notifications.
- No AI runs on page load or keystroke.
- `WebAdress` compatibility remains unchanged.
- `frontend/src/pages/legacy-pages.tsx` was not modified.
- SQLite data was not reset or destructively migrated.
- Search and notification queries use bounded result limits.
- Sensitive paths, tokens, and raw secret-like environment values are not surfaced to the frontend.

## Validation

Commands run:

- `npm run lint:structure` — PASS
- `npm run typecheck` — PASS
- `npm run check` — PASS
- `npm run build` — PASS

Additional smoke validation:

- Backend service-level smoke for search, Ask InoLead, and notifications passed.
- Frontend build passed with the new command-center components.
- A later sandboxed live `curl` smoke check to localhost could not be repeated because the approval reviewer rejected escalation due to usage-limit constraints. This was an execution-environment limitation, not a TypeScript/build failure.

Known build warning:

- Vite reports that the main frontend chunk is larger than 500 kB. This is a non-failing warning that predates this phase's overall architecture and should be handled in a future performance/code-splitting pass.

## Risks

- Notification derivation currently relies on existing local CRM data quality. If older records have incomplete lifecycle fields, notification quality may be conservative.
- Ask InoLead is deterministic in this phase. Richer narrative answers will require a future explicit, gated AI synthesis flow.
- Global Search ranking is practical but simple; advanced ranking can be improved after real usage feedback.
- The notification lifecycle table is additive, but old derived notifications can reappear if their keys intentionally change in future phases.

## Deferred Work

Deferred to later phases:

- AI synthesis for Ask InoLead with explicit user action and Content Quality Gate.
- Natural-language CRM mutations.
- Proposal/deck generation from Ask InoLead.
- Google Calendar/Gmail/Drive/Slides mutations from command actions.
- Advanced global command palette actions beyond open/copy/read/dismiss/snooze.
- Full visual QA screenshots and responsive polish for Phase 20 Final QA / Release Candidate.
- Frontend bundle code splitting.

## Next Recommended Phase

Proceed to Phase 19 or the next user-selected phase after confirming Phase 18 behavior in the running local app.
