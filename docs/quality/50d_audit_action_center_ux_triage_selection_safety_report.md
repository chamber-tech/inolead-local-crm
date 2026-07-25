# Phase 50D — Audit Action Center UX, Triage Logic, and Selection Safety

Date: 2026-07-20

## Outcome

The Audit workspace is now a decision-first triage center. It opens on `Start Here`, explains each finding in operational language, separates safe/manual/AI-assisted work, and keeps run history below the action queues. No AI or audit executes on page load.

Selection is bounded to 500 findings in both frontend and backend. `Select page` selects only the 50 visible rows, while `Select first 500 matching` is the only cross-page bulk selection action. Mixed selections are previewed as eligible and ineligible before a job can be created.

## Changed files

- `backend/src/schemas/audit.schema.ts`
- `backend/src/db/repositories/intelligenceAudit.repo.ts`
- `backend/src/routes/audit.routes.ts`
- `backend/src/services/audit/reprocessing.service.ts`
- `frontend/src/types/audit.ts`
- `frontend/src/api/audit.api.ts`
- `frontend/src/pages/AuditReprocessingPage.tsx`
- `frontend/src/components/audit/AuditActionPreview.tsx`
- `frontend/src/components/audit/AuditFindingDrawer.tsx`
- `frontend/src/components/audit/AuditFindingsWorkspace.tsx`
- `frontend/src/components/audit/AuditQueueRail.tsx`
- `frontend/src/styles/audit-reprocessing.css`
- `docs/quality/50d_audit_action_center_ux_triage_selection_safety_report.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Implementation details

### Selection safety

- Shared 500-item limit is enforced by frontend selection controls, Zod request schemas, and a defensive service check.
- Backend returns a clear validation error when a preview or job request exceeds 500 findings.
- Duplicate finding IDs are rejected by the service.
- Findings are paged at 50 rows.
- `Select page` selects only the current page.
- `Select first 500 matching` selects a deterministic bounded subset of the filtered queue.
- A persistent selection notice explains the limit, current count, clearing behavior, and mixed-action warning.

### Triage semantics

- `Resolve`: closes the finding as addressed and stores a readable disposition reason.
- `Ignore permanently`: remains ignored across future deterministic audits until explicitly reopened.
- `Skip for now`: closes only the current cycle; a future audit reopens it if the issue is reproduced.
- `Reopen`: clears triage disposition metadata and returns the finding to the open queue.
- Reasons and timestamps are stored in existing `metadata_json`; no schema reset or destructive migration was needed.

### Finding metadata and routing

Backend responses now include curated actionability metadata:

- issue title
- explanation
- operational impact
- recommended action
- fixability class
- suggested mode
- route label and availability
- risk level
- last detected time
- triage disposition and reason

The UI renders these curated fields and does not expose raw metadata JSON.

### Mode behavior

- `audit_only`: explicit, deterministic, read-only audit.
- `safe_auto_fix`: only existing deterministic handlers; no AI and no text overwrite.
- `review_required`: creates a human-review job without changing source content.
- `ai_refresh_selected`: creates a guarded review job only for AI-eligible selected findings. Audit itself does not call AI.
- `full_refresh_selected`: records eligible selected findings for a guarded interactive workflow and requires typed confirmation. Audit itself does not regenerate or overwrite content.

Preview responses include selected, eligible and ineligible counts, eligible IDs, risk, confirmation requirement, expected changes, non-actions, per-item eligibility reasons, and routed workflows. Job creation submits eligible IDs only.

## Browser verification

Verified against the running local application:

- Page opens on `Start Here`; Run History is not the default view.
- Existing live data rendered 2,051 open findings without raw JSON or `[object Object]`.
- `Select page (50)` selected exactly 50 findings.
- `Select first 500 matching` selected exactly 500 findings.
- Mixed safe-fix preview separated 46 eligible and 454 ineligible findings.
- AI-assisted preview separated 440 eligible findings and showed that no AI runs from Audit.
- Guarded full-review preview separated 468 eligible findings and required typed `confirm` before job creation.
- Confirmation dialogs were opened and cancelled; no reprocessing job was created during QA.
- Finding drawer displayed explanation, impact, recommendation, fixability, route, last detected date, and lifecycle actions.
- Skip → reopen, ignore → reopen, and resolve → reopen were tested; the record was restored to its original open state.
- Ignore persistence was tested across a later explicit audit; the finding remained ignored and was then restored to open.
- Reloading the page did not create an audit run. The latest run stayed at `#11` until the explicit `Run Audit Only` action.
- Two explicit deterministic audit runs completed successfully during lifecycle verification.
- No AI, send, Google mutation, or external mutation was executed.

Responsive CSS was reviewed for 1440×900, 1280×800, and 1024×768 breakpoints. The available in-app browser surface reported a scaled 3878×2181 viewport and did not expose exact viewport emulation, so exact pixel screenshots at those three dimensions remain a manual visual-QA follow-up. The implemented breakpoints collapse finding actions at 1280, move the action rail below the workspace near 1024, and switch to a single-column mobile layout below 760.

## Backend safety verification

- A 501-item preview request returned HTTP 422 with: `Selection is limited to 500 findings per action.`
- Existing ignored lifecycle behavior remains durable across audit runs.
- Safe-fix eligibility is validated in preview and again during job creation.
- No new safe-fix handler was added.
- No database reset, delete, destructive migration, or bulk AI operation was performed.

## Required commands

All passed on 2026-07-20:

- `npm run lint:structure` — PASS
- `npm run typecheck` — PASS
- `npm run check` — PASS
- `npm run build` — PASS

## Risks and deferred work

- Exact 1440×900, 1280×800, and 1024×768 screenshot capture remains manual because the connected in-app browser did not provide viewport emulation.
- Existing historical jobs remain visible; this phase did not alter or delete them.
- AI/full-refresh jobs intentionally remain routing records. Actual generation continues only inside existing interactive, review-first workflows.
- Triage reasons currently use safe default copy from quick actions. A future phase may add an optional reason-entry modal without changing lifecycle semantics.

## Safety conclusion

Phase 50D meets the requested triage and selection-safety behavior without destructive data changes, secret inspection, AI-on-load, automatic AI execution, sending, or external-service mutations.
