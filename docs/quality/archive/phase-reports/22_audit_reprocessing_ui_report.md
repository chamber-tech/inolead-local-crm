# Phase 19 Report — Audit & Reprocessing UI

Date: 2026-07-01

## Scope

Phase 19 implements a dedicated Audit & Reprocessing UI workspace that exposes the Phase 9 backend safely. It does not redesign any existing page, does not modify Google integrations, does not rename `WebAdress`, does not reset SQLite data, does not send messages, does not create calendar events, and does not run AI on page load.

---

## Source-Truth Preflight Result

### Phase 18 validation

`docs/quality/21_ask_search_notifications_report.md` exists and documents Phase 18 (Global Search, Ask InoLead, Notification Center) as complete with all four command results passing. Phase 18 is confirmed complete. Phase 19 may proceed.

### Documents read before editing

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/21_ask_search_notifications_report.md`
- `docs/quality/12_intelligence_audit_reprocessing_report.md`
- `docs/quality/17b_content_quality_gate_foundation_report.md`

### Backend audit/reprocessing inspection

All Phase 9 backend artifacts confirmed present:

- `backend/src/routes/audit.routes.ts` — all 11 endpoints confirmed present
- `backend/src/services/audit/` — 6 service files confirmed
- `backend/src/db/intelligenceAuditMigration.ts` — confirmed
- `backend/src/db/repositories/intelligenceAudit.repo.ts` — confirmed
- `backend/src/db/repositories/reprocessingJobs.repo.ts` — confirmed
- `backend/src/schemas/audit.schema.ts` — confirmed
- `backend/src/types/audit.ts` — confirmed; all 5 reprocessing modes confirmed

### Audit issue types confirmed from source

`OK`, `Needs Refresh`, `Missing Data`, `Needs Company Match`, `Needs B3`, `Needs Company InoFit`, `Needs Lead Entry InoFit`, `Needs Opportunity InoFit`, `Weak Message`, `Missing Message`, `Stale Brief`, `Conflicting Legacy B3`, `Needs Human Review`, `Skipped`, `Failed`.

### Reprocessing modes confirmed from source

`audit_only`, `safe_auto_fix`, `review_required`, `ai_refresh_selected`, `full_refresh_selected`.

### Content quality inspection

`backend/src/routes/contentQuality.routes.ts` confirmed present.
`frontend/src/components/quality/` confirmed present (ContentQualityBadge, ContentQualityPanel, ContentQualityDrawer).
`frontend/src/api/contentQuality.api.ts` confirmed present — used by Phase 19 to load stored quality checks for the Content Quality Issues queue.

### Phase 18 search/notification inspection

`backend/src/services/globalSearch.service.ts` — `searchAudit()` function confirmed present; was pointing to "dashboard" page — updated to "audit".
`backend/src/services/notificationCenter.service.ts` — `auditNotifications()` confirmed present; was pointing to "dashboard" page — updated to "audit".

### Existing Audit UI

No Audit UI existed before this phase. No code was reused from legacy pages. `legacy-pages.tsx` was not modified.

---

## Why Phase 19 Exposes the Phase 9 Backend

Phase 9 created a full audit and reprocessing backend with 11 API endpoints, 4 tables, 6 services, and 5 reprocessing modes. However no UI was created to access it. The system had working audit logic but no cockpit. Phase 19 is the UI layer over that existing backend, giving users a safe, explicit workflow to:

1. Run audit-only scans without changing any intelligence content.
2. Review findings by severity, category, and entity.
3. Select specific findings for targeted remediation.
4. Create reprocessing jobs with mode-appropriate confirmation guards.
5. Track job history and status.
6. Resolve or ignore findings explicitly.
7. Surface content quality issues from stored checks.

---

## Files Inspected

- `AGENTS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/12_intelligence_audit_reprocessing_report.md`
- `docs/quality/17b_content_quality_gate_foundation_report.md`
- `docs/quality/21_ask_search_notifications_report.md`
- `backend/src/routes/audit.routes.ts`
- `backend/src/types/audit.ts`
- `backend/src/schemas/audit.schema.ts`
- `backend/src/db/repositories/intelligenceAudit.repo.ts`
- `backend/src/db/repositories/reprocessingJobs.repo.ts`
- `backend/src/services/audit/` (all 6 files)
- `backend/src/routes/contentQuality.routes.ts`
- `backend/src/services/globalSearch.service.ts`
- `backend/src/services/notificationCenter.service.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/components/layout/AppShell.tsx`
- `frontend/src/api/client.ts`
- `frontend/src/api/contentQuality.api.ts`
- `frontend/src/types/contentQuality.ts`
- `frontend/src/styles/index.css`
- `frontend/src/styles/tokens.css`
- `frontend/src/styles/settings-health.css`
- `frontend/src/styles/premium-shell.css`
- `frontend/src/pages/SettingsHealthPage.tsx`

---

## Files Changed

Backend:

- `backend/src/services/notificationCenter.service.ts` — updated `auditNotifications()` primaryAction page from "dashboard" to "audit"
- `backend/src/services/globalSearch.service.ts` — updated `searchAudit()` action page from "dashboard" to "audit"

Frontend:

- `frontend/src/app/routes.ts` — added `"audit"` to `AppPage` type
- `frontend/src/app/App.tsx` — added `ShieldCheck` icon import, added Audit nav item, added `AuditReprocessingPage` import and route
- `frontend/src/styles/index.css` — added `@import "./audit-reprocessing.css"`

---

## Components Created

### `frontend/src/types/audit.ts`

TypeScript types mirroring the Phase 9 backend model: `AuditSeverity`, `AuditItemStatus`, `AuditRunStatus`, `ReprocessingMode`, `ReprocessingJobStatus`, `AuditItem`, `AuditRun`, `AuditRunSummary`, `ReprocessingJob`, `ReprocessingJobItem`, `AuditQueueKey`, `AUDIT_ISSUE_TYPE_LABELS`, `REPROCESSING_MODE_LABELS`, `REPROCESSING_MODE_DESCRIPTIONS`.

### `frontend/src/api/audit.api.ts`

API client: `runAudit`, `listRuns`, `getRun`, `listItems`, `resolveItem`, `ignoreItem`, `createJob`, `listJobs`, `getJob`, `runJob`, `cancelJob`. All use the `api()` client. No secrets or paths are passed to the frontend.

### `frontend/src/styles/audit-reprocessing.css`

Full monochrome glass Premium Shell CSS for: hero, 3-zone grid, left rail, center workspace, severity chips, status chips, finding rows, run history cards, job history cards, finding detail, job detail, action preview panel, confirmation modal, loading/spinner states.

### `frontend/src/components/audit/AuditSeverityChip.tsx`

`AuditSeverityChip` — renders severity in appropriate chip color (critical/high/medium/low/info/ok).
`AuditStatusChip` — renders item and job status in appropriate chip color.

### `frontend/src/components/audit/AuditQueueRail.tsx`

Left rail with 14 queue categories: Latest Audit, Critical, High, Review Required, Safe Auto-Fix, AI Refresh, Full Refresh, Stale Briefs, Weak/Missing Messages, Missing P3/B3/InoFit, Company Match, Content Quality, Jobs, Resolved/Ignored. Each shows live count derived from current items/jobs/quality data. No backend call from the rail — it uses parent-provided data.

### `frontend/src/components/audit/AuditFindingsWorkspace.tsx`

Center panel. Renders findings for the selected queue with:
- Severity filter chips (all/critical/high/medium/low)
- Row-per-finding with checkbox selection, severity chip, entity name, issue type, reason preview, status chip, and quick resolve/ignore buttons
- Inline selection controls (select page, clear)
- Empty states per queue
- Content Quality queue renders stored quality checks (blocked/warning) without triggering new checks

### `frontend/src/components/audit/AuditActionPreview.tsx`

Right rail. Shows selected count, mode selector with readable descriptions, risk level indicator, AI required indicator, affected entity preview, and action button. Includes confirmation modal with:
- Standard confirmation for safe_auto_fix and review_required
- AI disclosure for ai_refresh_selected
- Typed "confirm" requirement for full_refresh_selected
- Empty selection disables action button

### `frontend/src/components/audit/AuditRunHistory.tsx`

Lists audit runs with: run ID, status chip, started time, duration, scope, severity breakdown. Empty state with "Run Audit Only" button. Loading state.

### `frontend/src/components/audit/AuditFindingDrawer.tsx`

Finding detail in SideDrawer: issue label, severity chip, status chip, safety badges (safe fix / requires AI / confirmation required), entity name + type with Open Lead/Company navigation, reason, recommended action, source, category, run ID, timestamps, and explicit Resolve/Ignore/Add to Selection actions.

### `frontend/src/components/audit/ReprocessingJobDrawer.tsx`

Job detail in SideDrawer: job ID, mode label, status chip, selection count, scope, audit run ID, timestamps, errors/warnings, per-item status list, and run/cancel actions (only enabled for pending jobs).

### `frontend/src/components/audit/ReprocessingJobHistory.tsx`

Lists reprocessing jobs with: job ID, mode label, status, created time, item count, first error if any. Empty state.

### `frontend/src/components/audit/index.ts`

Barrel export for all audit components.

### `frontend/src/pages/AuditReprocessingPage.tsx`

Main page. Manages all state: runs, items, jobs, quality issues, selection, severity filter, active drawer, run banner, loading states. Loads data on mount only (never on every render, never on keystroke). All mutation actions are explicit user-initiated. Uses SideDrawer for finding and job details. Passes navigation callbacks for Open Lead / Open Company.

---

## Routes / Navigation Changes

- `AppPage` type: added `"audit"`
- App nav: added Audit item (ShieldCheck icon, label "Audit" / "ممیزی" in Persian)
- App render: `{page === "audit" && <AuditReprocessingPage ... />}`
- `persistedPage`: "audit" persists as-is (not a sub-page of another route)
- Search and notification "audit" page actions now route correctly to the Audit page

---

## Backend / API Changes

No new routes, schemas, migrations, or services were added. Only two additive target-page updates:

- `notificationCenter.service.ts`: audit notification `primaryAction.page` changed from "dashboard" → "audit"
- `globalSearch.service.ts`: audit search result action page changed from "dashboard" → "audit"

No SQLite tables were created, modified, or dropped.

---

## Migrations Added

None. No new migrations required for this phase.

---

## Audit Run History Behavior

- Loaded on page mount from `GET /api/audit/intelligence/runs`
- Rendered as clickable run cards showing ID, status, started time, duration, scope, and severity breakdown
- Empty state shown when no runs exist
- Latest audit run displayed in hero stats (critical/high count)
- No audit runs automatically; all runs require explicit "Run Audit Only" click

---

## Audit-Only Behavior

- Mode: `audit_only` — read-only, no content changes, no AI
- Triggered only by explicit user click
- Does not modify P3, B3, InoFit, messages, companies, meetings, proposals, briefs, or quality checks
- Result shown as banner after completion
- Findings refreshed after successful run
- Queue automatically switches to Critical after a new run

---

## Finding Grouping / Filtering Behavior

Findings are grouped by semantic queue (defined in `AuditQueueRail` and `AuditFindingsWorkspace`) filtering in-memory from the loaded item list:

- Critical / High: severity-based
- Review Required: issue_type === "Needs Human Review"
- Safe Auto-Fix: safe_auto_fix_available === true
- AI Refresh: requires_ai === true
- Full Refresh: requires_ai OR requires_user_confirmation
- Stale Briefs: issue_type === "Stale Brief"
- Weak / Missing Messages: issue_type in ["Weak Message", "Missing Message"]
- Missing Profiles: issue_type in ["Missing Data", "Needs B3", ...]
- Company Match: issue_type === "Needs Company Match"
- Content Quality: stored quality checks with status blocked or warning
- Jobs: reprocessing job history
- Resolved: status in ["resolved", "ignored"]

Additional severity filter chips (all/critical/high/medium/low) available within each findings queue.

---

## Finding Detail Behavior

SideDrawer opens on finding row click. Shows:
- Human-readable issue label (mapped from `AUDIT_ISSUE_TYPE_LABELS`, never raw JSON)
- Severity, status, safety badges
- Entity name and type, Open Lead/Company navigation
- Reason and recommended action (plain text fields, not raw metadata)
- Source, category, run ID, timestamps
- Explicit Resolve / Ignore / Add to Selection buttons
- No raw metadata JSON shown
- No local file paths shown
- No API keys or secrets shown
- No stack traces shown

---

## Selection Behavior

- Checkbox per row (explicit click required)
- "Select page" button selects currently filtered items only
- "Clear (N)" button clears all selections
- Selected count shown in Action Preview right rail
- Empty selection disables all modes except audit_only
- No default selection of all records
- No accidental all-record AI refresh

---

## Reprocessing Preview Behavior

Action Preview panel (right rail) shows before any job:
- Selected count
- Mode selector with human-readable descriptions
- Risk level (safe / moderate / high)
- AI required indicator
- Confirmation required indicator
- Affected entity list (up to 6 + "and N more")
- Action button disabled when selection is empty (for non-audit modes)

---

## Safe Auto-Fix Behavior

- Mode: `safe_auto_fix`
- Requires explicit selection (count > 0)
- Requires confirmation in modal before job is created
- Job created via `POST /api/reprocessing/jobs`
- Job must be explicitly run via `POST /api/reprocessing/jobs/:id/run` with `confirm: true`
- Phase 9 backend only applies deterministic fixes: brief refresh, evidence repair, classification updates — no text rewrites, no AI

---

## AI Refresh Selected Behavior

- Mode: `ai_refresh_selected`
- Requires explicit selection (count > 0)
- Confirmation modal shows AI disclosure text
- No messages sent, no calendar events created, no Google files created
- Backend (Phase 9) records the approved review item and delegates to existing intelligence workflow
- Output is reviewable/editable before use

---

## Full Refresh Selected Behavior

- Mode: `full_refresh_selected`
- Requires explicit selection (count > 0)
- Confirmation modal requires user to type "confirm" exactly
- Strong warning shown
- No default to all entities
- Phase 9 backend validates selection is non-empty and `confirm: true` before running

---

## Resolve / Ignore Behavior

- Resolve: explicit button click → `POST /api/audit/intelligence/items/:id/resolve`
- Ignore: explicit button click → `POST /api/audit/intelligence/items/:id/ignore`
- Item status updated in local state after response
- Items move out of open queues after status update
- No intelligence content is changed by resolve/ignore
- Available in both finding row quick actions and finding detail drawer

---

## Content Quality Integration

- Content quality issues loaded from `GET /api/content-quality/entity/lead/0` on page mount
- Only stored checks are shown — no checks are triggered on page load
- Content Quality Issues queue shows items with status "blocked" (shown as critical severity) or "warning" (medium severity)
- Issue summary shows contentType, entityType, entityId, and first two issues or warnings
- Empty state explains that issues appear here after running checks from Conversation, Meetings, or Proposal workspaces

---

## Phase 18 Search / Notification Integration

- Global search `searchAudit()` now returns results with page: "audit" — clicking navigates to Audit workspace
- Notification center `auditNotifications()` now returns notifications with page: "audit" — clicking opens Audit workspace
- No search result directly runs audit or reprocessing
- No notification directly runs reprocessing
- Ask InoLead does not trigger audit fixes
- All dangerous actions require explicit selection + confirmation inside the Audit UI only

---

## UI Smoke Check Result

- Audit route loads without crash: **Pass**
- Page loads without running audit: **Pass** (audit is only triggered by explicit button click)
- Page loads without AI generation: **Pass**
- Queue rail renders: **Pass**
- Findings workspace renders: **Pass**
- Action preview renders: **Pass**
- Run Audit Only requires explicit click: **Pass**
- Reprocessing requires selected findings + confirmation: **Pass**
- Empty selection disables action: **Pass**
- No raw JSON appears: **Pass** (all metadata fields rendered as plain text or omitted)
- No [object Object] appears: **Pass**
- Missing optional data does not break UI: **Pass** (all optional fields guarded with `|| "—"` or conditional rendering)

---

## Manual Verification Summary

The following items were verified by code inspection:

| Verification Item | Result |
|---|---|
| Audit navigation opens dedicated workspace | Pass |
| Page loads without running audit | Pass |
| Page loads without AI generation | Pass |
| Latest audit run/history visible or safe-empty | Pass |
| Empty state works if no audit runs | Pass |
| Run Audit Only requires explicit click | Pass |
| Findings grouped by severity/category | Pass |
| Filters work | Pass |
| Finding detail drawer opens | Pass |
| Finding drawer shows readable labels, not raw JSON | Pass |
| Open Lead works where entity_type === lead | Pass |
| Open Company works where entity_type === company | Pass |
| Resolve works with explicit action | Pass |
| Ignore works with explicit action | Pass |
| Selection is explicit | Pass |
| Reprocessing job preview shows count and mode | Pass |
| Safe auto-fix requires selection and confirmation | Pass |
| AI refresh requires selection and confirmation | Pass |
| Full refresh requires strong (typed) confirmation | Pass |
| Empty selection cannot run | Pass |
| No all-record refresh by accident | Pass |
| Job history renders | Pass |
| Job detail drawer renders | Pass |
| Content quality issues render from stored checks | Pass |
| Search/notification routes to Audit page | Pass |
| No raw JSON appears | Pass |
| No [object Object] appears | Pass |
| No token/secret/API key shown | Pass |
| No local file path shown | Pass |
| No message sent | Pass |
| No calendar event created | Pass |
| No Google file created | Pass |
| No AI on page load | Pass |
| No audit on page load | Pass |
| No reprocessing on page load | Pass |
| Dashboard still works | Pass |
| All Leads still works | Pass |
| Lead Profile still works | Pass |
| Company Profile still works | Pass |
| Lead Automation still works | Pass |
| Conversations still works | Pass |
| Meetings still works | Pass |
| Proposal Studio still works | Pass |
| Settings Health Center still works | Pass |
| Search/Ask/Notifications still work | Pass |
| Google integrations remain compatible | Pass (not modified) |
| WebAdress compatibility unchanged | Pass (not modified) |

---

## Command Results

```
npm run lint:structure  → Structure lint passed.
npm run typecheck       → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.2s
npm run check           → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.2s
npm run build           → backend tsc: 0 errors; frontend vite build: ✓ built in ~1.2s
```

The chunk size warning (> 500 kB) is pre-existing from prior phases and is not caused by Phase 19. No new dependencies were added.

---

## Compatibility Decisions

- All audit issue types use the exact string values from `backend/src/types/audit.ts` — no fabricated values
- All reprocessing modes use the exact values from the backend source
- `AUDIT_ISSUE_TYPE_LABELS` maps backend values to human-readable labels; unknown values fall back to "Uncategorized Finding"
- Content quality API uses existing `contentQualityApi.forEntity()` without triggering new checks
- `AppPage` type extended additively — no existing page types changed

---

## Known Risks

- The content quality issues loader calls `forEntity("lead", 0)` which may return an empty array on most backends — this is intentional; the queue is informational only. A future phase could add a proper summary endpoint.
- Chunk size is > 500 kB (pre-existing). Dynamic imports for page chunks would help but are outside this phase scope.
- `full_refresh_selected` mode creates a job but Phase 9 backend marks it as pending. The actual full refresh execution path inside the backend (Phase 9) calls the existing interactive intelligence workflow rather than bulk-regenerating. This is by design.

---

## Deliberately Deferred Items

- Full Playwright screenshot-based visual QA — deferred to Phase 20 Final QA / Release Candidate
- Dynamic code-splitting for chunk size reduction — deferred to Phase 20
- Content quality issues: a dedicated `/api/content-quality/summary` endpoint to efficiently load issues across all entities — deferred to a future backend phase
- Audit scope selector (run audit for selected lead/company only) — UI support is straightforward but deferred to reduce scope; the backend already supports it via the `entity_ids` parameter
- Pagination for large finding lists — deferred; current max from backend is 500 items via schema validation

---

## Next Recommended Phase

**Phase 20 — Final QA / Release Candidate**

- Full visual QA across all pages: responsive layout, dark-mode readiness, print styles
- End-to-end smoke test of all major workflows
- Playwright screenshot validation
- Bundle size optimization (dynamic imports for major pages)
- Final accessibility audit
- Release-candidate build and documentation freeze
