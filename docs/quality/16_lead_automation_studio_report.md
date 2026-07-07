# Phase 13 - Lead Automation Studio Report

## Scope

Phase 13 replaces the routed Lead Automation experience with a dedicated, review-first AI Workflow Studio. The legacy implementation remains untouched in `legacy-pages.tsx` and is no longer used by the application route.

The workflow is intentionally staged. Selecting an existing lead or PDF does not send a message, save CRM data, or trigger generation on page load. AI work begins only after an explicit user action.

## Files Changed

- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/components/automation/AutomationStepper.tsx`
- `frontend/src/components/automation/PdfUploadCard.tsx`
- `frontend/src/components/automation/CompanyMatchPanel.tsx`
- `frontend/src/components/automation/AutomationResultPreview.tsx`
- `frontend/src/components/automation/OutreachDraftPanel.tsx`
- `frontend/src/components/automation/SourceEvidencePreview.tsx`
- `frontend/src/components/automation/index.ts`
- `frontend/src/api/automation.api.ts`
- `frontend/src/types/automation.ts`
- `frontend/src/styles/lead-automation.css`
- `frontend/src/styles/index.css`
- `frontend/src/app/App.tsx`
- `frontend/src/types/lead.ts`
- `backend/src/routes/automation.routes.ts`
- `backend/src/db/repositories/automationRuns.repo.ts`
- `backend/src/services/companyLinking.service.ts`
- `backend/src/leads.ts`
- `backend/src/types.ts`

Google integration files, Google Sheets mapping, SQLite migrations, Dashboard, All Leads, Lead Profile, Company Profile, and `legacy-pages.tsx` were not changed.

## Components Created

- `AutomationStepper`: compact eight-stage workflow with generated, reused, skipped, failed, pending confirmation, and needs review states.
- `PdfUploadCard`: PDF validation, duplicate guard, explicit extraction action, and duplicate record navigation.
- `CompanyMatchPanel`: extracted/normalized account identity, confidence, reasoning, signals, manual confirmation, create-new, review, and unassigned actions.
- `AutomationResultPreview`: lead identity, P3, B3, Company InoFit, Lead Entry InoFit, and opportunity previews.
- `OutreachDraftPanel`: compact message summary with full review/edit/copy/improve/save controls in a drawer.
- `SourceEvidencePreview`: compact evidence summary with a bounded detail drawer.

The page also includes generation/reuse grouping, next-best-action guidance, audit preview, overwrite confirmation for existing leads, and a saved-run success state.

## APIs Used

- `POST /api/automation/check-pdf-duplicate`
- `POST /api/automation/research-from-pdf`
- `POST /api/automation/research-from-lead`
- `POST /api/automation/b3`
- `POST /api/automation/opportunities`
- `POST /api/automation/outreach`
- `GET /api/automation/runs/:id`
- `GET /api/leads`
- `GET /api/leads/:id`
- `POST /api/leads/duplicates`
- `POST /api/leads`
- `PUT /api/leads/:id`

`GET /api/automation/runs/:id` was added as a read-only endpoint so the audit preview can show the persisted run state without exposing raw database JSON.

## Stepper Behavior

1. Import PDF validates extension, MIME type, non-empty content, and the 20 MB limit.
2. Extract Lead is completed only after explicit extraction succeeds.
3. Detect / Match Company displays the match truth and blocks company-level generation when confirmation is required.
4. Generate P3 reflects generated or reused person intelligence.
5. Generate / Reuse B3 reflects the backend `automationStage` status and skips safely for an unassigned company.
6. Generate InoFit distinguishes Company InoFit from Lead Entry InoFit.
7. Draft Outreach requires an explicit action and never sends automatically.
8. Save to CRM requires an explicit action and an additional overwrite confirmation for existing leads.

Completed steps remain reviewable. Long content is displayed in drawers rather than expanding the command surface.

## Company Matching Behavior

- High-confidence existing matches are shown as reused.
- Medium-confidence matches pause company-level intelligence and provide Link to Existing Company, Create New Company, Review Match, and Keep Unassigned actions.
- Unknown/unassigned companies skip B3 and Company InoFit while allowing a deliberately limited Lead Entry InoFit path.
- A manually confirmed existing company ID is carried through Save and applied through the existing company matching service. This prevents a confirmed match from reverting to pending during persistence.
- No company or intelligence record is overwritten automatically.

## Generated / Reused / Skipped / Pending Summary

The right rail groups all eight stages under:

- Generated
- Reused
- Skipped
- Pending confirmation
- Needs review
- Failed
- Warnings

The command card separately identifies the next best action and explains why it is needed.

## Result Preview Behavior

- Lead Identity shows role, company, location, and priority.
- Company Match shows confidence, normalized identity, evidence signals, and the recommended decision.
- P3 is always lead-scoped.
- B3 is presented as company-scoped and reports generated/reused/skipped state.
- Company InoFit and Lead Entry InoFit are separate previews.
- Opportunity angles are explicitly selectable before outreach generation.
- Audit Preview reads the persisted automation run when a run ID exists.
- Objects are formatted as readable field/value content; raw JSON is never rendered.

## Outreach Preview Behavior

The summary card shows the primary platform, salutation, available channels, and a bounded excerpt. The detail drawer shows lead, company, message type, platform, quality status, missing-context guidance, CTA strength, editable copy, Copy, Edit, Improve, and Save controls. Save persists the reviewed draft only; no send endpoint is called.

## Source Evidence Behavior

The compact card shows the number and first evidence claims. The drawer shows a bounded PDF text summary, extracted role, company, contact details, confidence, and evidence limitations. Full raw automation JSON is not exposed.

## Manual Verification

- Confirmed by code inspection: no AI request occurs on page load; only the lead list is fetched.
- Confirmed by code inspection: file validation rejects non-PDF, empty, and over-20-MB files before research.
- Confirmed by code inspection: duplicate checking occurs before research and blocks the run when a duplicate exists.
- Confirmed by code inspection: no message send API is used.
- Confirmed by code inspection: existing-lead persistence is blocked until overwrite confirmation is checked.
- Confirmed by type/build validation: optional intelligence and company fields do not create type or render failures.
- Confirmed by route inspection: Dashboard, All Leads, Lead Profile, and Company Profile routing remains unchanged.
- Confirmed by repository inspection: Google integrations and `WebAdress` compatibility were not modified.
- In-app visual inspection could not be completed because the browser controller rejected local-page access under its URL security policy. No alternate browser-control workaround was used. The current local dev tab remains available for user verification.
- A live valid-PDF AI run was deliberately not started during verification because it would consume external AI capacity and create a persisted automation run. The explicit user workflow remains available in the local app.

## Command Results

All required commands passed after implementation:

- `npm run lint:structure` - PASS
- `npm run typecheck` - PASS
- `npm run check` - PASS
- `npm run build` - PASS

## Known Risks

- The staged research API performs P3 extraction and company detection in one explicit request, so stages 2 through 4 become available together after extraction.
- A medium-confidence company confirmation is held in the reviewed frontend run until Save. Closing the page before saving discards that unsaved decision.
- AI generation still depends on the configured Vertex/Gemini credentials and quota.
- Visual QA should be repeated in the in-app browser once its localhost policy permits automation access.

## Deliberately Deferred

- Automatic message sending.
- Automatic generation on page load.
- Background batch automation.
- Changes to Google OAuth, Sheets, Calendar, or Gmail behavior.
- Changes to Dashboard, All Leads, Lead Profile, Company Profile, or legacy page behavior.
- Destructive cleanup of legacy automation code or historical lead-level B3/InoFit storage.
- Persisting an unfinished browser-side review session across app restarts.
