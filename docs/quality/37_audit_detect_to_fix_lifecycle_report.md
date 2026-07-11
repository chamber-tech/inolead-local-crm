# Phase 37 — Audit Detect-to-Fix Lifecycle Report

Date: 2026-07-11

## Scope

Phase 37 turns the Audit/Reprocessing workflow into a more actionable Detect -> Deduplicate -> Group -> Select -> Preview Fix -> Confirm -> Apply -> Resolve / Ignore loop.

This phase stayed intentionally narrow. It did not redesign the full app, did not add new AI provider routing, did not redesign Lead Automation, and did not touch `frontend/src/pages/legacy-pages.tsx`.

## Files inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- `docs/quality/MASTER_PHASE_HISTORY.md`
- `docs/quality/35a_ai_provider_orchestrator_azure_primary_report.md`
- `docs/quality/35b_modal_focus_reply_persistence_hotfix_report.md`
- `docs/quality/36_engagement_lifecycle_foundation_report.md`
- `docs/quality/archive/phase-reports/12_intelligence_audit_reprocessing_report.md`
- `docs/quality/archive/phase-reports/22_audit_reprocessing_ui_report.md`
- `docs/quality/archive/phase-reports/17b_content_quality_gate_foundation_report.md`
- `docs/quality/archive/phase-reports/13_lead_profile_redesign_report.md`
- `docs/quality/archive/phase-reports/14_company_intelligence_ui_report.md`
- `docs/quality/archive/phase-reports/16_lead_automation_studio_report.md`
- `backend/src/db/intelligenceAuditMigration.ts`
- `backend/src/db/repositories/intelligenceAudit.repo.ts`
- `backend/src/db/repositories/reprocessingJobs.repo.ts`
- `backend/src/routes/audit.routes.ts`
- `backend/src/schemas/audit.schema.ts`
- `backend/src/services/audit/intelligenceAudit.service.ts`
- `backend/src/services/audit/reprocessing.service.ts`
- `backend/src/services/audit/leadAudit.service.ts`
- `backend/src/services/audit/companyAudit.service.ts`
- `backend/src/services/audit/briefAudit.service.ts`
- `frontend/src/pages/AuditReprocessingPage.tsx`
- `frontend/src/api/audit.api.ts`
- `frontend/src/types/audit.ts`
- `frontend/src/components/audit/AuditActionPreview.tsx`
- `frontend/src/components/audit/AuditFindingDrawer.tsx`
- `frontend/src/components/audit/AuditFindingsWorkspace.tsx`
- `frontend/src/components/audit/AuditQueueRail.tsx`
- `frontend/src/components/audit/ReprocessingJobDrawer.tsx`
- `frontend/src/app/App.tsx`

## Files changed

Phase 37 changes:

- `backend/src/db/repositories/intelligenceAudit.repo.ts`
- `backend/src/routes/audit.routes.ts`
- `backend/src/schemas/audit.schema.ts`
- `backend/src/services/audit/intelligenceAudit.service.ts`
- `backend/src/services/audit/reprocessing.service.ts`
- `frontend/src/api/audit.api.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/components/audit/AuditActionPreview.tsx`
- `frontend/src/components/audit/AuditFindingDrawer.tsx`
- `frontend/src/components/audit/AuditQueueRail.tsx`
- `frontend/src/components/audit/ReprocessingJobDrawer.tsx`
- `frontend/src/pages/AuditReprocessingPage.tsx`
- `frontend/src/types/audit.ts`
- `docs/quality/37_audit_detect_to_fix_lifecycle_report.md`

The worktree already contained uncommitted Phase 35A, 35B, and 36 files. Those were preserved and are not counted as Phase 37 changes.

## Existing audit/reprocessing model found in source

The source already had:

- `intelligence_audit_runs`
- `intelligence_audit_items`
- `reprocessing_jobs`
- `reprocessing_job_items`
- audit-only run route
- item resolve/ignore routes
- reprocessing job create/list/detail/run/cancel routes
- deterministic lead/company/brief/message audit services
- safe deterministic fix runner for selected jobs
- Audit/Reprocessing UI with queues, finding rows, job history, and a right action panel

The missing pieces were deduplication, visible lifecycle refresh, reopen support, a useful fix preview, clearer workflow routing, and non-silent UI error/action feedback.

## Deduplication strategy

`intelligenceAuditRepo.addItem(...)` now checks for an existing lifecycle match before inserting.

Deduplication key:

- `entity_type`
- `entity_id`
- `issue_type`
- metadata subtype, when present

Behavior:

- Existing open matching finding is refreshed with the latest run id, severity, reason, action, safety flags, source, and metadata.
- Existing resolved matching finding is reopened when the issue is reproduced by a new audit.
- Existing ignored matching finding remains ignored and is refreshed without creating a new open duplicate.
- New findings are inserted only when no lifecycle match exists.
- `OK` records are stored as resolved/current-history records rather than active unresolved work.
- After each audit run, open findings for audited entities that are not reproduced are automatically marked resolved with metadata indicating the audit run that resolved them.

No audit rows are hard-deleted.

## Audit item lifecycle states

Supported item states after this phase:

- `open`
- `resolved`
- `ignored`

Added/normalized behavior:

- Resolve updates the item to `resolved` and the UI visibly updates.
- Ignore updates the item to `ignored` and the UI visibly updates.
- Reopen updates `resolved` or `ignored` findings back to `open`.
- Resolved/Ignored queue remains available for closed findings.

No destructive migration was required.

## Safe deterministic fix behavior

Safe fixes remain selected and explicit:

- The Action & Preview panel calls a read-only preview endpoint before job creation.
- Safe auto-fix jobs can include only open findings with `safe_auto_fix_available=true`.
- Job creation is explicit.
- Job execution now asks for browser confirmation before applying deterministic fixes.
- Running safe fixes still uses the existing backend safe-fix runner.

Examples of safe behavior preserved:

- high-confidence company match apply only when available
- source evidence creation only from an existing imported local PDF source
- deterministic brief refresh from stored data
- deterministic message classification refresh without rewriting message text
- follow-up-date repair only from an existing sent date

## AI-required refresh behavior

AI-required findings are not fixed automatically.

The preview endpoint returns review-first guidance for AI-required items:

- no AI runs during preview
- no AI runs when the Audit page loads
- AI/full refresh job creation requires selected findings
- AI/full refresh job execution records review intent and delegates actual content generation to the existing interactive workflow
- no source content is silently overwritten

Phase 35A provider routing remains untouched in Phase 37.

## Issue-to-workflow routing behavior

The finding drawer now shows a Fix Workflow section and routes to the nearest implemented workflow:

- missing/weak message -> Conversations for the lead
- missing P3 / lead-entry InoFit -> Lead Automation
- missing company B3 / company InoFit -> Company Profile when entity context is available
- missing meeting brief -> Meetings
- proposal/deck/artifact issue -> Proposal Studio
- general lead/company issue -> existing Open Lead/Open Company controls

When no exact workflow is available, the drawer shows a deferred/unavailable state rather than a broken button.

## Reprocessing job behavior

Existing job model was retained.

Changes:

- added read-only `POST /api/reprocessing/preview`
- added `POST /api/audit/intelligence/items/:id/reopen`
- job creation rejects missing items, closed items, and unsafe selections for `safe_auto_fix`
- job run button now requires explicit browser confirmation
- after a job runs, audit items reload so resolved safe-fix items disappear from active queues or visibly change state
- UI mutation errors are surfaced in the banner instead of being silently swallowed

## Command results

Final required command suite:

- `npm run lint:structure` — PASS
- `npm run typecheck` — PASS
- `npm run check` — PASS
- `npm run build` — PASS

Additional deterministic verification:

- backend/frontend compile pass during iteration — PASS
- rollback audit dedup verification — PASS
- rollback resolve/ignore/reopen verification — PASS

Rollback dedup verification result:

- first selected audit run created 6 open fixture findings
- second selected audit run left 6 open fixture findings
- duplicate unresolved key count: `0`
- open `OK` finding count: `0`
- rollback fixture persisted count: `0`

## Manual/browser verification steps

Browser automation was attempted through the required in-app browser skill:

- `iab` was unavailable: `Browser is not available: iab`
- browser discovery returned `[]`

Therefore live browser click-through could not be honestly completed in this environment.

Manual/browser checklist status:

1. Open Audit/Reprocessing page — browser blocked.
2. Run audit once — covered by rollback service verification.
3. Record unresolved issue count — covered by rollback service verification.
4. Run audit again — covered by rollback service verification.
5. Confirm duplicate unresolved findings are not created — PASS by rollback verification.
6. Select an audit item — UI path compiled; browser blocked.
7. Confirm Action & Preview panel shows useful action information — preview endpoint and UI compiled; browser blocked.
8. Resolve item and confirm visible state change — PASS by rollback service verification and UI state update code.
9. Ignore item and confirm visible state change — PASS by rollback service verification and UI state update code.
10. Safe deterministic fix preview before apply and confirmation before apply — preview endpoint, UI preview, and run confirmation implemented; browser blocked.
11. AI-required item routes or deferred action without auto-AI — implemented by preview/drawer routing; browser blocked.
12. No raw JSON or `[object Object]` — UI renders strings, labels, and curated preview fields.
13. No AI on page load — confirmed by code inspection; preview/audit calls are explicit.
14. No destructive SQLite change — no migration added and rollback verifications left no fixture records.

## Safety verification

- No `.env.local` content was inspected, printed, copied, summarized, or exposed.
- No provider secrets were exposed to frontend code.
- `WebAdress` was not renamed.
- `frontend/src/pages/legacy-pages.tsx` was not touched.
- No SQLite reset, deletion, destructive migration, or hard-delete of audit history was added.
- No AI call was added on page load.
- No AI call was added on keystroke.
- No auto-send behavior was added.
- LinkedIn/WhatsApp copy-only behavior was not changed.
- Gmail/Calendar/Meet/Docs/Slides/Drive mutations were not added.
- Generated content still remains review-first in existing workflows.
- AWS live smoke tests were not run.

## Known risks

- Browser click-through remains outstanding until a browser instance is available.
- Existing historical duplicate audit rows are not deleted. The new dedup strategy prevents/refreshes duplicates going forward.
- Existing ignored findings remain ignored on rerun; this is deliberate so user intent is respected.
- Auto-resolve depends on the selected audit scope. Meeting findings are resolved only when they are included in the audited entity set.
- Some exact issue-to-workflow routes depend on the entity type/id available in the audit item. When the target entity cannot be inferred, the UI shows a deferred action.

## Deferred items

- Full audit UI redesign.
- Dedicated server-side audit item action-router metadata for every future issue type.
- Full content-quality global query endpoint.
- Bulk AI regeneration.
- Automatic P3/B3/InoFit/proposal generation from Audit.
- Automatic Gmail/Calendar/Docs/Slides/Drive mutations.
- Cleanup/archival strategy for pre-existing duplicate historical findings.
