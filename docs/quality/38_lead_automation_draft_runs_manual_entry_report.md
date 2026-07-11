# Phase 38 — Lead Automation Draft Runs, Manual Entry, and Resume Workflow

## Scope

Phase 38 makes Lead Automation a review-first workflow with draft persistence, resume support, manual lead entry, and safer context-aware entry from Lead Profile. This phase intentionally avoided a broad UI redesign, AI provider routing changes, AWS smoke tests, legacy page edits, and any destructive data migration.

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
- `docs/quality/37_audit_detect_to_fix_lifecycle_report.md`
- `docs/quality/archive/phase-reports/16_lead_automation_studio_report.md`
- `docs/quality/archive/phase-reports/25c_lead_automation_existing_lead_picker_report.md`
- `docs/quality/archive/phase-reports/25c_r_lead_picker_and_sidebar_ia_fix_report.md`
- `docs/quality/archive/phase-reports/08_company_matching_pipeline_report.md`
- `backend/src/db/repositories/automationRuns.repo.ts`
- `backend/src/routes/automation.routes.ts`
- `backend/src/services/accountAutomation.service.ts`
- `backend/src/services/ai/aiClient.ts`
- `backend/src/services/companyMatching.service.ts`
- `backend/src/services/leads.service.ts`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/components/automation/*`
- `frontend/src/api/automation.api.ts`
- `frontend/src/types/automation.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/components/audit/AuditFindingDrawer.tsx`
- `frontend/src/pages/AuditReprocessingPage.tsx`
- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/styles/lead-automation.css`

## Files changed

- `backend/src/db/repositories/automationRuns.repo.ts`
- `backend/src/routes/automation.routes.ts`
- `frontend/src/api/automation.api.ts`
- `frontend/src/types/automation.ts`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/app/App.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/styles/lead-automation.css`
- `docs/quality/38_lead_automation_draft_runs_manual_entry_report.md`

## Existing automation run model found in source

- `automation_runs` already existed and stored `lead_id`, `company_id`, `opportunity_id`, `run_type`, `status`, `stage_summary_json`, `warnings_json`, `error_message`, `started_at`, and `completed_at`.
- Existing staged PDF automation created `running` runs and appended step records into `stage_summary_json`.
- Existing run completion only supported `status='running'`.
- Lead Automation already supported PDF import and an existing lead picker, but it did not expose a durable draft/resume workflow.
- Existing generation actions were mostly explicit button actions. B3/InoFit/outreach already asked for confirmation before replacing an existing preview.

## Final draft/resume model

- Reused `automation_runs`; no schema migration was added.
- Draft runs use `run_type='lead_automation_draft'` and `status='draft'`.
- Draft state is stored as a `draft_snapshot` record in `stage_summary_json`.
- The latest snapshot is returned as `draftSnapshot` on automation run API responses.
- Snapshot fields are allow-listed and include:
  - input mode
  - current step
  - selected lead/opportunity
  - PDF filename/size metadata
  - duplicate result
  - source lead
  - cached research/B3/InoFit/outreach outputs
  - manual lead edits
  - saved lead
  - overwrite confirmation flag
  - review status
- Draft discard is a soft status update to `cancelled`; no run rows are deleted.

## Manual lead mode behavior

- Lead Automation now has a Manual Lead mode.
- Users can enter name, company, role, email, phone/WhatsApp, LinkedIn/web, location, and category without a PDF.
- Manual save calls the existing lead creation API and does not call AI.
- Manual lead saves mark generated intelligence fields empty and set manual evidence context.
- Manual edits can also be opened from an active reviewed run via “Edit manually”.

## Existing lead mode behavior

- Existing lead mode remains explicit: selecting a lead does not run AI by itself.
- The selected lead is preserved in draft snapshots.
- Lead Profile missing P3, missing Lead Entry InoFit, and missing primary company actions now open Lead Automation with the current lead pre-selected.
- Existing lead research still only starts after the user clicks the explicit reviewed-run button.
- Existing lead overwrite protection remains in place before saving reviewed intelligence back to the CRM.

## PDF mode behavior

- PDF import remains explicit.
- Duplicate check runs when a file is chosen.
- AI extraction/research only runs after the explicit PDF start action.
- Cached outputs can be saved in a draft and resumed without automatically regenerating.

## Step controls implemented

- Save draft.
- Resume draft.
- Soft discard draft with explicit confirmation.
- Manual edit path.
- Existing regenerate confirmations for B3, InoFit, and outreach remain in place.
- Stepper selection still allows moving back to previous reviewed steps.
- CRM save/apply remains explicit.

## Context-aware entry behavior

- Lead Profile missing-intelligence actions now pass the current lead into Lead Automation.
- Navigation from generic Automation keeps no stale target.
- Audit findings already expose navigation metadata for Lead Automation; deeper targeted step routing from audit subtype remains deferred.
- All Leads quick actions still route generically to Lead Automation; preserving a lead-specific target from that drawer is deferred.

## Token/cost protection behavior

- No AI generation is triggered by page load.
- Draft listing on page load reads saved runs only.
- Resuming a draft restores cached outputs and does not call research/generation endpoints.
- Manual form edits do not call AI on keystrokes.
- Regeneration remains a user-triggered action, with confirmation when replacing cached previews.

## API/data contract changes

- Added `GET /automation/drafts`.
- Added `POST /automation/drafts`.
- Added `PUT /automation/drafts/:id`.
- Added `POST /automation/drafts/:id/discard`.
- Extended automation run records with `leadId`, `companyId`, `opportunityId`, `runType`, `startedAt`, `completedAt`, and `draftSnapshot`.
- Added frontend `AutomationInputMode` and `AutomationDraftSnapshot` types.
- Added frontend API helpers for draft list/create/update/discard.

## Command results

- `npm run lint:structure` — passed.
- `npm run typecheck` — passed.
- `npm run check` — passed.
- `npm run build` — passed.

## Manual/browser verification steps

Browser verification could not be completed in this Codex session because the in-app browser backend was unavailable. The browser connector reported `Browser is not available: iab`, and `agent.browsers.list()` returned `[]`. The required click-through should be performed locally with these steps:

1. Open Lead Automation.
2. Start a PDF import run.
3. Move at least one step forward.
4. Save draft, leave the page, and return.
5. Resume the draft and confirm no AI generation starts automatically.
6. Use the stepper to go back to a previous step.
7. Use “Edit manually” and confirm edits are shown in the manual form.
8. Confirm regenerate prompts appear before replacing existing B3/InoFit/outreach previews.
9. Start Manual Lead mode with no PDF.
10. Enter lead/company data manually.
11. Save the lead and confirm no AI endpoints are called.
12. Open the saved lead from All Leads/Lead Profile.
13. Start Existing Lead mode and confirm selected lead context is preserved.
14. From Lead Profile, click a missing P3/InoFit/company completion action and confirm Lead Automation opens with that lead selected.
15. Confirm discard asks for explicit confirmation.
16. Confirm no AI runs on page load, resume, or keystroke.
17. Confirm no raw JSON or `[object Object]` appears in visible UI.

## Safety verification

- `frontend/src/pages/legacy-pages.tsx` was not changed.
- `.env.local` was not opened or inspected.
- No secrets or tokens were exposed to frontend code.
- No SQLite reset, delete, or destructive migration was performed.
- No migration was added; the existing `automation_runs` table is reused.
- No AI-on-load behavior was added.
- No AI-on-keystroke behavior was added.
- No auto-send behavior was added.
- No Gmail, Calendar, Meet, Docs, Slides, or Drive mutation was added.
- LinkedIn and WhatsApp behavior remains copy/review oriented.
- Generated content remains reviewable/editable before save.
- Phase 35B modal/drawer focus implementation was not rewritten.

## Known risks

- Draft snapshots are stored in `stage_summary_json`; very large cached outputs can make run rows larger over time.
- Drafts remain visible until explicitly discarded or superseded; there is no retention policy yet.
- Manual lead save uses the existing create lead API and does not add a dedicated “manual automation apply” endpoint.
- Browser verification remains pending due unavailable in-app browser in this environment.

## Deferred items

- Audit subtype-specific targeted step routing.
- All Leads drawer lead-specific automation target.
- Company Profile to company-specific automation context.
- Dedicated apply-step endpoints for individual reviewed outputs.
- Draft retention/cleanup policy.
- Richer back/continue controls per individual step beyond the existing stepper and action buttons.
