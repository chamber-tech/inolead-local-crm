# InoLead Master Phase History

Generated: 2026-07-09 01:40

This file is a compact documentation-only consolidation of archived phase reports.

Original reports are preserved under:

docs/quality/archive/phase-reports/

## Phase Summary

### 00 — InoLead Project Audit

- Source report: `archive/phase-reports/00_project_audit.md`
- Scope: This audit covers the current local-first InoLead CRM source tree before the next UI/UX redesign phase. The goal is to reduce project weight, improve safety, and prepare the codebase for incremental refactoring without breaking the existing CRM workflow.

### 01 — InoLead Cleanup Report

- Source report: `archive/phase-reports/01_cleanup_report.md`

### 02 — InoLead Quality Checklist

- Source report: `archive/phase-reports/02_quality_checklist.md`

### 03 — Phase 0 - Cleanup Verification Report

- Source report: `archive/phase-reports/03_cleanup_verification_report.md`

### 04 — Phase 1 - Frontend Extraction Report

- Source report: `archive/phase-reports/04_frontend_extraction_report.md`

### 05 — Phase 2 - Design Token Foundation Report

- Source report: `archive/phase-reports/05_design_tokens_report.md`

### 06 — Phase 3 - Backend Modularization Report

- Source report: `archive/phase-reports/06_backend_modularization_report.md`

### 07 — Phase 4 - Account-Based Intelligence Migration Report

- Source report: `archive/phase-reports/07_account_based_migration_report.md`
- Scope: This phase changes the persistence model only. It does not redesign the UI, change Google integrations, change Google Sheet columns, or rename `WebAdress`.

### 08 — Phase 5 - Company Matching and Account Automation Pipeline Report

- Source report: `archive/phase-reports/08_company_matching_pipeline_report.md`
- Scope: Phase 5 makes PDF research, lead creation, and automation account-aware. No UI redesign was performed. Google OAuth, Sheets, Calendar, Gmail, and the `WebAdress` mapping were not changed.
- Known risks: - Live Vertex/Gemini generation was not invoked during automated verification to avoid quota cost and external authentication side effects. Deterministic matching, persistence, reuse, and skip branches were tested locally. - Existing company records have limited domains, aliases, countries, cities, and industries, so many abbreviation-only matches correctly remain medium confidence until enriched or confirmed. - Two Phase 4 leads remain without a safely identified company. - Pre-existing orphan ...

### 09 — Phase 6 Decision Brief System Report

- Source report: `archive/phase-reports/09_decision_briefs_report.md`
- Scope: Phase 6 adds a backend-first Decision Brief System. It converts existing lead, company, opportunity, P3, B3, InoFit, outreach, follow-up, meeting, and company-match data into short operational guidance. No UI redesign, Google integration change, Google Sheets mapping change, `WebAdress` rename, database reset, or destructive migration was performed.
- Known risks: - Command-center deterministic backfill currently limits lead refresh to the top 30 active leads per request to keep request cost bounded. - Legacy brief rows may have an empty `source_hash`; they remain readable and are replaced only when the corresponding modern brief is generated. - Meeting briefs use the compatibility scope described above until a future additive schema revision can safely broaden the original constraint. - Direct database writes outside service/route paths do not trigger re...
- Commands: | Command | Result | |---|---| | `npm run lint:structure` | PASS | | `npm run typecheck` | PASS | | `npm run check` | PASS | | `npm run build` | PASS | | `node scripts/validate-phase6.mjs` | PASS |

### 10 — Phase 7 Global Premium UI System Report

- Source report: `archive/phase-reports/10_ui_system_report.md`
- Scope: Phase 7 establishes the reusable Premium Monochrome Glass Command UI foundation. It deliberately does not redesign Dashboard, Lead Profile, Company Profile, Automation, Meetings, Emails, Reports, or Settings. Existing page logic and API contracts remain in place behind the new global shell and primitives. No backend workflow, Google integration, Google Sheets mapping, SQLite data, route, or `WebAdress` compatibility behavior was changed.
- Commands: | Command | Result | |---|---| | `npm run lint:structure` | PASS | | `npm run typecheck` | PASS | | `npm run check` | PASS | | `npm run build` | PASS |

### 11 — Phase 8 Dashboard Redesign Report

- Source report: `archive/phase-reports/11_dashboard_redesign_report.md`
- Scope: Phase 8 replaces the legacy KPI-first Dashboard with a Decision & Action Command Center. Only the Dashboard route and its dedicated frontend components were redesigned. Lead Profile, Company Profile, All Leads, Automation, Meetings, Emails, Settings, backend logic, Google integrations, Google Sheets compatibility, SQLite data, routes, and `WebAdress` compatibility were not changed.
- Known risks: - The command-center endpoint performs deterministic cache backfill on load; large future datasets may benefit from background refresh even though no heavy AI is called. - The Dashboard can open existing lead and meeting flows. A dedicated Company Profile route is not available yet, so company details remain in the safe brief modal. - Source content can mix Persian and English because existing briefs preserve their generated language. - The old Dashboard implementation remains as inactive legacy...
- Commands: | Command | Result | |---|---| | `npm run lint:structure` | PASS | | `npm run typecheck` | PASS | | `npm run check` | PASS | | `npm run build` | PASS |

### 12 — Phase 9: Intelligence Audit and Reprocessing Report

- Source report: `archive/phase-reports/12_intelligence_audit_reprocessing_report.md`
- Scope: Phase 9 adds a deterministic audit layer over the account-based intelligence model and a guarded reprocessing queue. It does not redesign profile or lead-management UI, modify Google integrations, change Google Sheets compatibility, rename `WebAdress`, or overwrite existing intelligence automatically.
- Known risks: - Deterministic message review intentionally favors explainable heuristics and can produce false positives for unusual writing styles. - A missing source hash is treated as stale even when older content is otherwise still usable. - Company records with no related lead require explicit human confirmation because company-only intent was not captured by the legacy schema. - The current dataset contains no opportunities, so opportunity audit behavior was validated structurally rather than against a ...

### 13 — Phase 10: Lead Profile Redesign

- Source report: `archive/phase-reports/13_lead_profile_redesign_report.md`

### 14 — Phase 11: Company Intelligence UI

- Source report: `archive/phase-reports/14_company_intelligence_ui_report.md`
- Changed/created files summary:
  Frontend:
  - `frontend/src/pages/CompaniesPage.tsx`
  - `frontend/src/pages/CompanyProfilePage.tsx`
  - `frontend/src/components/companies/CompanyHero.tsx`
  - `frontend/src/components/companies/CompanyEntryBrief.tsx`
  - `frontend/src/components/companies/CompanyPanels.tsx`
  - `frontend/src/components/companies/index.ts`
  - `frontend/src/api/companies.api.ts`
  - `frontend/src/types/company.ts`
  - `frontend/src/styles/company-intelligence.css`
  - ...
- Known risks: - Account priority is currently derived from the highest linked-lead score because the company schema has no dedicated priority field. - Timeline is assembled from available relationship, outreach, meeting, and evidence events rather than a dedicated event-sourcing table. - Companies with many contacts show the first six ranked records in the compact map; a future full relationship drawer can expose all contacts. - Existing B3/InoFit generation depends on the configured AI provider and authentic...

### 14B — Phase 11B: Entity UI Truth and Polish

- Source report: `archive/phase-reports/14b_entity_ui_truth_and_polish_report.md`
- Known risks: - Local gap detection intentionally errs toward showing incomplete intelligence rather than a false clear state. - Evidence expectations are currently entity-level; future audit configuration may distinguish records that intentionally require no evidence. - The live dataset has no active Company B3, so populated Company B3 visual behavior remains covered by component/build logic rather than a live record. - Legacy location data can contain extraction noise; Phase 11B displays stored values but d...

### 15 — Phase 12 - All Leads Redesign Report

- Source report: `archive/phase-reports/15_all_leads_redesign_report.md`
- Changed/created files summary:
  - `backend/src/routes/leads.routes.ts`
  - `frontend/src/api/leads.api.ts`
  - `frontend/src/app/App.tsx`
  - `frontend/src/types/lead.ts`
  - `frontend/src/components/leads/index.ts`
  - `frontend/src/styles/index.css`
- Known risks: - Most legacy company links have `company_match_status = unknown`; deterministic priority correctly sends many of them to Needs Company Match until confirmation data improves. - Deterministic message quality is intentionally conservative and is not a replacement for a reviewed audit. - Bulk audit depends on the existing audit route and its guardrails. - Table view is intentionally dense and may be slower than Work Queue on lower-powered mobile devices.
- Commands: | Command | Result | |---|---| | `npm run lint:structure` | PASS | | `npm run typecheck` | PASS | | `npm run check` | PASS | | `npm run build` | PASS | Production build transformed 1,630 frontend modules successfully. Backend TypeScript build also passed.

### 15B — Phase 12B - All Leads Company Match Truth Report

- Source report: `archive/phase-reports/15b_all_leads_company_truth_report.md`
- Changed/created files summary:
  - `backend/src/routes/leads.routes.ts`
  - `frontend/src/types/lead.ts`
  - `frontend/src/components/leads/lead-operations.ts`
  - `frontend/src/components/leads/LeadFilters.tsx`
  - `frontend/src/components/leads/LeadIntelligenceChips.tsx`
- Known risks: - Legacy linked companies remain explicitly unverified until an accepted match workflow confirms them; this is intentional truth, not an automatic upgrade. - New status spellings outside the recognized pending/confirmed sets fall back to linked-unverified when a readable linked company exists. - The current dataset has no pending candidates, so pending UI logic was validated by code paths and type/build checks rather than a live pending record. - Primary queue counts follow operational priority....
- Commands: | Command | Result | |---|---| | `npm run lint:structure` | PASS | | `npm run typecheck` | PASS | | `npm run check` | PASS | | `npm run build` | PASS | The production build transformed 1,630 frontend modules successfully. Backend TypeScript compilation also passed.

### 16 — Phase 13 - Lead Automation Studio Report

- Source report: `archive/phase-reports/16_lead_automation_studio_report.md`
- Scope: Phase 13 replaces the routed Lead Automation experience with a dedicated, review-first AI Workflow Studio. The legacy implementation remains untouched in `legacy-pages.tsx` and is no longer used by the application route. The workflow is intentionally staged. Selecting an existing lead or PDF does not send a message, save CRM data, or trigger generation on page load. AI work begins only after an explicit user action.
- Changed/created files summary:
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
  - ...
- Known risks: - The staged research API performs P3 extraction and company detection in one explicit request, so stages 2 through 4 become available together after extraction. - A medium-confidence company confirmation is held in the reviewed frontend run until Save. Closing the page before saving discards that unsaved decision. - AI generation still depends on the configured Vertex/Gemini credentials and quota. - Visual QA should be repeated in the in-app browser once its localhost policy permits automation ...
- Commands: All required commands passed after implementation: - `npm run lint:structure` - PASS - `npm run typecheck` - PASS - `npm run check` - PASS - `npm run build` - PASS

### 16B — Phase 13B - Lead Automation Studio UI Layout Fix

- Source report: `archive/phase-reports/16b_lead_automation_ui_layout_fix_report.md`
- Changed/created files summary:
  - `frontend/src/pages/LeadAutomationPage.tsx`
  - `frontend/src/styles/lead-automation.css`
  - `frontend/src/styles/premium-shell.css`
  - `docs/quality/16b_lead_automation_ui_layout_fix_report.md`
  No backend automation, Google integration, Google Sheets, `WebAdress`, Dashboard, All Leads, Lead Profile, Company Profile, or legacy page behavior was changed.
- Known risks: - The browser automation surface enforces a minimum 480px CSS viewport, so 390px was validated through the active mobile breakpoint and containment rules rather than a literal 390px browser capture. - Very long generated content remains intentionally summarized in cards and must be reviewed in the existing drawer.
- Commands: - `npm run lint:structure` - PASS - `npm run typecheck` - PASS - `npm run check` - PASS - `npm run build` - PASS

### 17 — Phase 14 — Conversation & Outreach Workspace Report

- Source report: `archive/phase-reports/17_conversation_outreach_workspace_report.md`
- Scope: Phase 14 replaces the message-only view with a dedicated Conversation & Outreach Workspace. It covers message review, safe draft versioning, explicit send/copy tracking, manual reply capture, suggested-response drafting, no-reply follow-up drafting, communication history, and commercial handoffs. The implementation is intentionally local-first and additive. Existing lead fields, lifecycle functions, Gmail routes, Google Sheets compatibility, and `WebAdress` behavior remain unchanged.
- Changed/created files summary:
  Backend additions:
  - `backend/src/db/communicationEventsMigration.ts`
  - `backend/src/db/repositories/communicationEvents.repo.ts`
  - `backend/src/routes/communication.routes.ts`
  - `backend/src/schemas/communication.schemas.ts`
  - `backend/src/services/communicationTimeline.service.ts`
  - `backend/src/services/suggestedResponse.service.ts`
  - `backend/src/services/followUpDraft.service.ts`
  Backend updates:
  - `backend/src/db.ts`
  - ...
- Known risks: - Communication state is compatibility-derived from both timeline events and legacy lead fields until a later migration makes the timeline authoritative. - Gmail does not currently expose a draft-creation route; Phase 14 supports explicit send through the existing route and manual copy workflows. - The deterministic quality audit may mark a strong short message for review when company or role wording differs from stored text. - Final browser screenshot verification remains outstanding because th...
- Commands: - `npm run lint:structure` — PASS - `npm run typecheck` — PASS - `npm run check` — PASS - `npm run build` — PASS

### 17B — Phase 14B — Content Quality Gate Foundation Report

- Source report: `archive/phase-reports/17b_content_quality_gate_foundation_report.md`
- Scope: Phase 14B adds a reusable, stored content-quality layer and integrates it lightly into the existing Conversation & Outreach Workspace. It does not redesign any existing page and does not implement Phase 15 or Phase 16 workflows. The quality lifecycle is now: `Generate Draft -> Deterministic Check -> Passed / Warning / Blocked / Not Checked -> Human Review -> Save / Approve Warning / Copy / Confirmed Send / Handoff`
- Changed/created files summary:
  Backend additions:
  - `backend/src/db/contentQualityChecksMigration.ts`
  - `backend/src/db/repositories/contentQualityChecks.repo.ts`
  - `backend/src/schemas/contentQuality.schemas.ts`
  - `backend/src/services/contentQualityDeterministic.service.ts`
  - `backend/src/services/contentQualityAiReview.service.ts`
  - `backend/src/services/contentQuality.service.ts`
  - `backend/src/routes/contentQuality.routes.ts`
  Backend updates:
  - `backend/src/db.ts`
  - ...
- Known risks: - Deterministic claim verification is conservative and cannot prove every company fact without structured evidence references. - Contact validation allows the known InoFamily sender address/phone while requiring lead contact details to exist in source facts. - AI review depends on the configured Vertex/Gemini session and quota; deterministic quality remains available if AI is unavailable. - Existing historical content is intentionally Not Checked until a user explicitly reviews it or regenerates...
- Commands: - `npm run lint:structure` — PASS - `npm run typecheck` — PASS - `npm run check` — PASS - `npm run build` — PASS

### 18 — Phase 15 — Meetings Workspace & Meeting Lifecycle Validation Report

- Source report: `archive/phase-reports/18_meetings_workspace_report.md`
- Scope: Phase 15 validated and lightly completed the existing Meetings Workspace and meeting lifecycle source. The work stayed inside meeting lifecycle safety, routing, timeline readability, and report creation. This phase did not start Phase 16 and did not implement proposal generation, presentation generation, export studio, Google Slides, Google Meet transcript import automation, or AI meeting summary automation.
- Changed/created files summary:
  - `frontend/src/components/meetings/MeetingDrawers.tsx`
  - `frontend/src/pages/MeetingsWorkspacePage.tsx`
  - `frontend/src/components/messages/CommunicationTimeline.tsx`
  - `backend/src/services/meetingLifecycle.service.ts`
  - `backend/src/routes/meetings.routes.ts`
  - `docs/quality/18_meetings_workspace_report.md`
  No Google integration code, Google Sheets mapping, `WebAdress` compatibility, SQLite reset logic, or `frontend/src/pages/legacy-pages.tsx` behavior was changed.
- Known risks: - `docs/PROJECT_INSTRUCTIONS.md` is missing from the repository, so this phase could not inspect it. - Warning-level meeting summaries are not forced through a separate “approve warning” UI yet; blocked summaries are prevented from final save. - Browser screenshot automation was intentionally deferred by the updated Phase 15 visual QA policy. - Live Google Calendar creation was not performed, to avoid real external mutations during validation.
- Commands: | Command | Result | | --- | --- | | `npm run lint:structure` | Pass | | `npm run typecheck` | Pass | | `npm run check` | Pass | | `npm run build` | Pass |

### 19 — Phase 16 Report — Proposal, Presentation & Export Studio

- Source report: `archive/phase-reports/19_proposal_presentation_export_studio_report.md`
- Scope: Implemented Phase 16 only: a local-first Sales Artifact Studio for proposals, presentation decks, briefs, Markdown export, external artifact links, and brand metadata. This phase did not redesign Dashboard, All Leads, Lead Profile, Company Profile, Lead Automation, Conversation Workspace, Meetings, Settings, Sync Logs, or Google integrations.
- Changed/created files summary:
  - `backend/src/db.ts`
  - `backend/src/app.ts`
  - `backend/src/db/salesArtifactsMigration.ts`
  - `backend/src/db/repositories/brandAssets.repo.ts`
  - `backend/src/db/repositories/salesArtifacts.repo.ts`
  - `backend/src/schemas/communication.schemas.ts`
  - `backend/src/schemas/salesArtifact.schemas.ts`
  - `backend/src/services/salesArtifacts.service.ts`
  - `backend/src/routes/salesArtifacts.routes.ts`
  - `frontend/src/api/proposals.api.ts`
  - ...
- Known risks: - Google Docs/Slides/PDF export is intentionally unavailable in this phase. - Markdown export downloads in the browser and records an export row; it does not write export files to disk. - Brand assets currently store safe metadata only, not binary logo uploads. - The deterministic draft generator is intentionally bounded and conservative; richer AI drafting can be added later behind explicit generation controls. - No exhaustive visual QA screenshots were taken in this phase.
- Commands: - `npm run typecheck` — Pass - `npm run lint:structure` — Pass - `npm run check` — Pass - `npm run build` — Pass Additional lightweight smoke: - Dev server was started after validation. Frontend reported `http://127.0.0.1:5174/`; backend reported `http://127.0.0.1:4100`. - API curl to `http://127.0.0.1:4100/api/sales-artifacts` from the sandbox returned `000`. A local unsandboxed retry was not available in this session because the escalation request was rejected by the environment usage limiter....

### 20 — Phase 17 Report — Settings, Sync Logs & Integration Health Center

- Source report: `archive/phase-reports/20_settings_sync_logs_integration_health_report.md`
- Scope: Implemented Phase 17 only: a dedicated Settings, Sync Logs & Integration Health Center for InoLead. This phase did not redesign Dashboard, All Leads, Lead Profile, Company Profile, Lead Automation, Conversation & Outreach, Meetings, Proposal Studio, Emails, or legacy pages. It replaced the primary Settings route with a new health cockpit and added safe read-only backend status aggregation.
- Changed/created files summary:
  - `backend/src/app.ts`
  - `backend/src/routes/systemHealth.routes.ts`
  - `backend/src/services/systemHealth.service.ts`
  - `frontend/src/api/settingsHealth.api.ts`
  - `frontend/src/app/App.tsx`
  - `frontend/src/pages/SettingsHealthPage.tsx`
  - `frontend/src/styles/index.css`
  - `frontend/src/styles/settings-health.css`
  - `frontend/src/types/settingsHealth.ts`
  - `docs/quality/20_settings_sync_logs_integration_health_report.md`
- Known risks: - Google account email is not shown in the new aggregate health endpoint to avoid external userinfo calls on page load; the existing `/google/status` route can still retrieve it separately. - Gmail status is scope/configuration based until the user explicitly tests Gmail read access. - Calendar/Meet status is scope/configuration based until the user explicitly tests Calendar. - Drive/Docs/Slides are correctly marked unavailable until real integrations are implemented. - Chunk-size warning remain...
- Commands: - `npm run typecheck` — Pass - `npm run lint:structure` — Pass - `npm run check` — Pass - `npm run build` — Pass Build note: - Vite emitted a non-failing chunk-size warning after bundling. This is deferred to a later performance/code-splitting pass.

### 21 — Phase 18 Report — Ask InoLead, Global Search & Notification Center

- Source report: `archive/phase-reports/21_ask_search_notifications_report.md`
- Scope: Implemented Phase 18 only: Global Search, Ask InoLead, and Notification Center. This phase did not redesign Dashboard, All Leads, Lead Profile, Company Profile, Lead Automation, Meetings, Proposal Studio, Settings, or legacy pages. It did not modify Google integrations, rename `WebAdress`, reset SQLite data, send email, create Google events/files, or run AI generation on page load.
- Changed/created files summary:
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
  - ...

### 22 — Phase 19 Report — Audit & Reprocessing UI

- Source report: `archive/phase-reports/22_audit_reprocessing_ui_report.md`
- Scope: Phase 19 implements a dedicated Audit & Reprocessing UI workspace that exposes the Phase 9 backend safely. It does not redesign any existing page, does not modify Google integrations, does not rename `WebAdress`, does not reset SQLite data, does not send messages, does not create calendar events, and does not run AI on page load. ---
- Changed/created files summary:
  Backend:
  - `backend/src/services/notificationCenter.service.ts` — updated `auditNotifications()` primaryAction page from "dashboard" to "audit"
  - `backend/src/services/globalSearch.service.ts` — updated `searchAudit()` action page from "dashboard" to "audit"
  Frontend:
  - `frontend/src/app/routes.ts` — added `"audit"` to `AppPage` type
  - `frontend/src/app/App.tsx` — added `ShieldCheck` icon import, added Audit nav item, added `AuditReprocessingPage` import and route
  - `frontend/src/styles/index.css` — added `@import "./audit-reprocessing.css"`
  ---
- Known risks: - The content quality issues loader calls `forEntity("lead", 0)` which may return an empty array on most backends — this is intentional; the queue is informational only. A future phase could add a proper summary endpoint. - Chunk size is > 500 kB (pre-existing). Dynamic imports for page chunks would help but are outside this phase scope. - `full_refresh_selected` mode creates a job but Phase 9 backend marks it as pending. The actual full refresh execution path inside the backend (Phase 9) calls ...
- Commands: ``` npm run lint:structure  → Structure lint passed. npm run typecheck       → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.2s npm run check           → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.2s npm run build           → backend tsc: 0 errors; frontend vite build: ✓ built in ~1.2s ``` The chunk size warning (> 500 kB) is pre-existing from prior phases and is not caused by Phase 19. No new dependencies were added. ---

### 23 — Phase 20 Report — Final QA / Release Candidate

- Source report: `archive/phase-reports/23_release_candidate_report.md`
- Scope: Phase 20 is the Final QA and Release Candidate pass for the InoLead Local CRM. It performs no new feature work, no new AI flows, no Google mutations, no data model changes, no destructive migrations, and no redesigns. It addresses blocker/high issues found during QA, implements safe bundle-size optimization via code-splitting, and produces this release-candidate report. ---
- Changed/created files summary:
  | File | Change |
  |---|---|
  | `frontend/vite.config.ts` | **Created** — added Vite config with React plugin and vendor-react manualChunks |
  | `frontend/src/app/App.tsx` | Converted 11 static page imports to `React.lazy()` dynamic imports; added `<Suspense>` wrapper around page rendering |
  | `frontend/src/styles/base.css` | Added `.page-fallback` CSS rule for Suspense loading state |
  | `frontend/src/components/ui/Overlays.tsx` | **Fixed HIGH issue** — added `createPortal` to `GlassModal` and `SideDrawer` so overlays render at `document.body`, bypassing `backdrop-filter` stacking context trap |
  | `frontend/src/components/layout/CommandBar.tsx` | **Fixed HIGH issue** — added `closingRef` debounce (300ms cooldown) to prevent search panel re-opening when focus returns after close; switched all `setPanel(null)` close calls to `closePanel()` |
  ---
- Known risks: 1. **`legacy-pages.tsx` in main bundle**: This file (140 kB source, ~60-80 kB minified) remains in the main bundle because `copy` (translation object) is imported synchronously by `App.tsx`. This is unavoidable without refactoring the translation system. The main bundle at 254 kB is still acceptable. 2. **Backend not running = all pages degrade to empty states**: This is by design (local-first app). All empty states are safe, readable, and actionable. No crashes observed. 3. **Google Docs/Slides...
- Commands: ``` npm run lint:structure  → Structure lint passed. npm run typecheck       → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.2s npm run check           → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.2s npm run build           → backend tsc: 0 errors; frontend vite build: ✓ built in ~1.2s ``` No chunk size warnings after code-splitting implementation. ---

### 23B — Phase 20B Report — Release Candidate QA Viewport Gap Closure

- Source report: `archive/phase-reports/23b_release_candidate_viewport_gap_report.md`
- Scope: Phase 20B closes the viewport QA evidence gap from Phase 20 (Release Candidate). Phase 20 documented visual QA at 1440×900, 1280×800, and 390×844. The required viewport matrix also included 1366×768 and 1024×768, for which no evidence was captured. This phase: - Adds visual QA evidence for 1366×768 and 1024×768 - Verifies all 11 required pages/surfaces at both viewports - Fixes no code unless a blocker/high issue is discovered during these checks - Does not add features, redesign pages, change backend behavior, modify Google integrations, rename WebAdress, reset/delete SQLite data, or add behavior to legacy-pages.tsx ---
- Changed/created files summary:
  **None.** No code changes were required. All pages and surfaces passed at both missing viewports.
  ---
- Commands: ``` npm run lint:structure  → Structure lint passed. npm run typecheck       → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.3s npm run check           → backend tsc noEmit: 0 errors; frontend vite build: ✓ built in ~1.2s npm run build           → backend tsc: 0 errors; frontend vite build: ✓ built in ~1.2s ``` No chunk size warnings (code-splitting from Phase 20 still in effect). ---

### 24 — Phase 21 - Codebase Hardening, Dead-Code Audit & Architecture Cleanup

- Source report: `archive/phase-reports/24_codebase_hardening_cleanup_report.md`
- Scope: Phase 21 was limited to behavior-preserving hardening and cleanup after the Phase 20 release-candidate work. This phase did not add features, redesign UI, modify Google integrations, change Google Sheets compatibility, rename `WebAdress`, inspect `.env.local`, reset/delete SQLite data, run AI generation, send email, create calendar events/files, or add behavior to `frontend/src/pages/legacy-pages.tsx`.
- Changed/created files summary:
  Lifecycle hardening:
  - `frontend/src/components/layout/CommandBar.tsx`
  - `frontend/src/components/command/GlobalCommandPalette.tsx`
  Unused import / unused local cleanup:
  - `frontend/src/components/audit/AuditQueueRail.tsx`
  - `frontend/src/components/companies/CompanyPanels.tsx`
  - `frontend/src/components/leads/LeadProfileHeader.tsx`
  - `frontend/src/components/leads/LeadProfileSections.tsx`
  - `frontend/src/components/meetings/MeetingContextRail.tsx`
  - `frontend/src/components/meetings/MeetingDrawers.tsx`
  - ...
- Commands: ### Audit-only commands ```bash find frontend/src/app frontend/src/pages frontend/src/components frontend/src/api frontend/src/types frontend/src/styles backend/src/routes backend/src/services backend/src/db backend/src/schemas backend/src/types -maxdepth 2 -type f | sort ``` Result: Pass, used to inspect current architecture surface. ```bash rg useEffect frontend/src backend/src ``` Result: Pass, used to audit frontend lifecycle hotspots. ```bash rg -n "setInterval|setTimeout|requestAnimationFr...

### 25 — Phase 22 UI/UX Debug & Polish Report

- Source report: `archive/phase-reports/25_ui_ux_debug_polish_report.md`
- Scope: Phase 22 was completed as a UI/UX debug and polish pass only. No new product workflow, backend business logic, database schema, migration, Google integration, Google Sheets compatibility change, `WebAdress` rename, SQLite reset/delete, AI generation, email send, calendar event, Google file creation, or `legacy-pages.tsx` behavior change was performed.
- Commands: | Command | Result | | --- | --- | | `npm run lint:structure` | Pass | | `npm run typecheck` | Pass | | `npm run check` | Pass | | `npm run build` | Pass |

### 25B — Phase 22B UI/UX Browser Verification & Regression Check

- Source report: `archive/phase-reports/25b_ui_ux_browser_verification_report.md`
- Scope: Phase 22B was limited to verifying the Phase 22 UI/UX polish changes in a browser/runtime environment and fixing only blocker/high regressions if found. No new features, redesigns, backend behavior changes, migrations, Google integration changes, Google Sheets compatibility changes, `WebAdress` changes, SQLite resets/deletes, AI generation, auto-send behavior, Google file/event/email creation, or `legacy-pages.tsx` behavior changes were made.
- Changed/created files summary:
  Report only:
  - `docs/quality/25b_ui_ux_browser_verification_report.md`
  No app source files were changed in Phase 22B.
- Commands: | Command | Result | | --- | --- | | `npm run lint:structure` | Pass — structure lint passed | | `npm run typecheck` | Pass — backend typecheck passed; frontend TypeScript/Vite build passed | | `npm run check` | Pass — backend typecheck passed; frontend TypeScript/Vite build passed | | `npm run build` | Pass — backend build passed; frontend production build passed |

### 25C — Phase 22C Report — Lead Automation Existing Lead Picker

- Source report: `archive/phase-reports/25c_lead_automation_existing_lead_picker_report.md`
- Scope: This phase was a focused UI/UX improvement for the existing CRM lead selector inside the Lead Automation page. The old native dropdown in the "Run with saved context" panel was replaced with a lightweight floating searchable picker. No backend business logic, schema, migrations, Google integrations, Google Sheets compatibility, `WebAdress` compatibility, SQLite data, AI generation behavior, auto-send behavior, or `legacy-pages.tsx` behavior was changed.
- Changed/created files summary:
  - `frontend/src/pages/LeadAutomationPage.tsx`
  - `frontend/src/styles/lead-automation.css`
  - `docs/quality/25c_lead_automation_existing_lead_picker_report.md`
- Known risks: - The picker is intentionally lightweight and not virtualized. It should scale better than the native dropdown through search and scroll, but extremely large lead lists may eventually benefit from virtualization. - Full Browser/viewport QA was not included in this focused implementation report; prior Browser runtime instability is documented in `docs/quality/25b_ui_ux_browser_verification_report.md`.
- Deferred: - Shared reusable command-combobox primitive for other pages. - Virtualized lead list for very large CRM datasets. - Broader Lead Automation layout redesign. - Sidebar IA cleanup from the attached Phase 22D prompt.
- Commands: All required commands passed: | Command | Result | |---|---| | `npm run lint:structure` | Pass | | `npm run typecheck` | Pass | | `npm run check` | Pass | | `npm run build` | Pass |

### 25C — Phase 22C-R Report — Lead Picker Rework + Sidebar IA Cleanup

- Source report: `archive/phase-reports/25c_r_lead_picker_and_sidebar_ia_fix_report.md`
- Scope: Corrective UI/UX phase for the visually rejected Phase 22C implementation: - Reworked the Lead Automation existing-lead selector from a clipped dropdown/popover into a portal modal picker. - Cleaned the sidebar information architecture so Lead Automation is a top CTA and primary navigation contains only the approved workspace pages. - Added Settings Health shortcuts for Audit & Reprocessing and Sync Logs while keeping their routes hidden from the primary sidebar. No backend behavior, database schema, migration, Google integration, Google Sheets compatibility, `WebAdress`, SQLite data, AI trigger, auto-send flow, or `legacy-pages.tsx` behavior was changed.
- Changed/created files summary:
  - `frontend/src/pages/LeadAutomationPage.tsx`
  - `frontend/src/styles/lead-automation.css`
  - `frontend/src/components/layout/AppShell.tsx`
  - `frontend/src/app/App.tsx`
  - `frontend/src/pages/SettingsHealthPage.tsx`
  - `frontend/src/styles/settings-health.css`
  - `frontend/src/pages/AllLeadsPage.tsx`
  - `frontend/src/styles/all-leads.css`
  - `frontend/src/styles/premium-shell.css`
  - `docs/quality/25c_r_lead_picker_and_sidebar_ia_fix_report.md`
  - ...
- Known risks: - The picker is client-side filtered. It should handle hundreds of leads through search-first behavior and the 30-result cap, but extremely large datasets may eventually need server search or virtualization. - At collapsed/sidebar mobile widths, nav labels are icon-only by design; accessible labels and titles are retained.
- Deferred: - Shared reusable command-picker primitive for other CRM selectors. - Virtualized lead search for very large local datasets. - A real Nurture workspace/tab if product requirements define it later.
- Commands: | Command | Result | | --- | --- | | `npm run lint:structure` | Pass | | `npm run typecheck` | Pass | | `npm run check` | Pass | | `npm run build` | Pass |

### 25D — Phase 22D Report - All Leads One-Page UX & Lead-Scoped Actions Fix

- Source report: `archive/phase-reports/25d_all_leads_one_page_and_lead_scoped_actions_report.md`
- Scope: Focused corrective UX/workflow phase for the All Leads page only: - Fixed Deck, Table, and fast-filter horizontal overflow risks. - Removed the persistent desktop left filter column. - Moved advanced filters into a drawer opened from the Filters button. - Made fast filters clickable and stateful. - Fixed lead-scoped Follow up and Open reply actions. No Content Quality, Companies, Company Profile, global shell/header redesign, backend schema, migration, Google integration, Gmail send, Calendar event, Meet link, AI-on-load, auto-send, or `legacy-pages.tsx` work was performed.
- Changed/created files summary:
  - `frontend/src/pages/AllLeadsPage.tsx`
  - `frontend/src/app/App.tsx`
  - `frontend/src/pages/ConversationWorkspacePage.tsx`
  - `frontend/src/components/leads/LeadFilters.tsx`
  - `frontend/src/components/leads/LeadOperationalCard.tsx`
  - `frontend/src/components/leads/LeadQuickActions.tsx`
  - `frontend/src/components/leads/LeadViews.tsx`
  - `frontend/src/styles/all-leads.css`
  - `docs/quality/25d_all_leads_one_page_and_lead_scoped_actions_report.md`
  - `docs/quality/25d_screenshots/*`
- Known risks: - The table is now a structured row/list hybrid; this is intentional to satisfy the no-horizontal-scroll requirement while keeping the Table label. - Follow-up scheduling updates lead fields through the existing lead update endpoint; a dedicated follow-up scheduling endpoint could better separate timeline note semantics later. - Conversation workspace lead preselection is page-state based, consistent with the current app, and is not persisted to localStorage.
- Deferred: - A real Nurture workflow and filters. - A dedicated follow-up scheduling API with first-class note/history semantics. - Virtualized rendering for very large lead datasets.
- Commands: | Command | Result | | --- | --- | | `npm run lint:structure` | Pass | | `npm run typecheck` | Pass | | `npm run check` | Pass | | `npm run build` | Pass |

### 25E — Phase 22E - Global Shell Header & Search Consolidation Report

- Source report: `archive/phase-reports/25e_global_shell_header_search_consolidation_report.md`
- Scope: - Cleaned the shared shell header so it shows only the active page title, the global search, Ask InoLead, notifications, and a compact language toggle. - Removed the redundant shared-header Settings gear while preserving the sidebar Settings navigation and route. - Consolidated duplicate page-level search bars on All Leads, Companies, and Conversations into the global header search. - Kept page-scoped filters and view controls because they narrow the current workspace rather than duplicate global search.
- Changed/created files summary:
  - `frontend/src/app/App.tsx`
  - `frontend/src/components/layout/AppShell.tsx`
  - `frontend/src/components/layout/CommandBar.tsx`
  - `frontend/src/components/messages/ConversationFilters.tsx`
  - `frontend/src/pages/AllLeadsPage.tsx`
  - `frontend/src/pages/CompaniesPage.tsx`
  - `frontend/src/pages/ConversationWorkspacePage.tsx`
  - `frontend/src/styles/premium-shell.css`
  - `frontend/src/styles/all-leads.css`
  - `frontend/src/styles/company-intelligence.css`
  - ...
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed. - `npm run dev` - frontend served at `http://127.0.0.1:5174/` because 5173 was already in use; backend dev process reported `EADDRINUSE` on `127.0.0.1:4100`, indicating an existing backend was already occupying the local API port during visual verification. - Playwright visual/header verification - initial sandbox launch failed on macOS MachPort permission, rerun outside s...

### 25F — Phase 22F - Companies, Company Profile, B3, Contact Discovery Report

- Source report: `archive/phase-reports/25f_companies_company_profile_b3_contact_discovery_report.md`
- Scope: - Fixed Companies page priority badge consistency and card alignment. - Reworked Company Profile into a decision-first structure. - Reworked Company B3 generation into a modal review workflow. - Split B3 generation preview from explicit B3 apply. - Made Contact Discovery company-aware with covered and recommended/missing roles. - Compacted Company Timeline with recent events first and a full timeline toggle. Out of scope: All Leads, global shell/header, Content Quality, Google integrations, migrations, `legacy-pages.tsx`, crawler/web discovery.
- Changed/created files summary:
  - `backend/src/routes/companies.routes.ts`
  - `backend/src/db/repositories/b3Profiles.repo.ts`
  - `backend/src/services/ai/core.ts`
  - `frontend/src/api/companies.api.ts`
  - `frontend/src/types/company.ts`
  - `frontend/src/types/lead.ts`
  - `frontend/src/pages/CompanyProfilePage.tsx`
  - `frontend/src/components/companies/CompanyHero.tsx`
  - `frontend/src/components/companies/CompanyPanels.tsx`
  - `frontend/src/styles/company-intelligence.css`
  - ...
- Known risks: - Live AI B3 generation was not invoked during visual verification to avoid generating content or mutating runtime data. The UI workflow and backend compile path were verified; the screenshot states were mocked. - Contact Discovery role matching is deterministic and keyword-based. It is now company-aware, but future phases may want a persisted target-role model for crawler handoff.
- Deferred: - Actual crawler/contact-finder implementation. - Persisted contact-discovery role records. - Dedicated full timeline drawer. - Company/Profile work beyond the scoped layout and workflow fixes. - Content Quality review for B3 drafts.
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed.

### 25G — Phase 22G - Content Quality Actions and Message Improvement Report

- Source report: `archive/phase-reports/25g_content_quality_actions_and_message_improvement_report.md`
- Scope: - Fixed Content Quality drawer action feedback and state separation. - Kept deterministic Quality Check and AI Review as separate explicit actions. - Added in-app AI Review confirmation before any AI request. - Made check/review results appear immediately in the drawer. - Fixed a conversation draft hydration race that could disable quality actions even when a current draft existed in the selected queue item. - Reworked Improve Message into an inline lead-scoped review workflow instead of routing improvement work to generic automation. Out of scope: Companies/Profile, shell/header, Content Quality backend rules, migrations, Google integrations, crawler/web discovery, and `legacy-pages.tsx`.
- Changed/created files summary:
  - `frontend/src/components/quality/ContentQualityDrawer.tsx`
  - `frontend/src/components/quality/ContentQualityPanel.tsx`
  - `frontend/src/pages/ConversationWorkspacePage.tsx`
  - `frontend/src/pages/AllLeadsPage.tsx`
  - `frontend/src/styles/content-quality.css`
  - `frontend/src/styles/all-leads.css`
  - `docs/quality/25g_screenshots/*`
  - `docs/quality/25g_content_quality_actions_and_message_improvement_report.md`
- Known risks: - The All Leads Improve Message save path updates the lead `msg` through the existing lead update API because the All Leads card does not have a specific communication event id. Event-specific replacement remains better handled from the Conversation workspace. - Playwright used route mocks to verify AI Review and Improve Message states without invoking live AI or mutating real runtime data.
- Deferred: - Event-scoped message replacement from All Leads when a current communication event id is available. - Persisting richer Content Quality context for lead-level improvement checks. - Content Quality rule tuning beyond the UX/action-state fix.
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed. - `npm run dev` - frontend served at `http://127.0.0.1:5174/`; backend dev process reported `EADDRINUSE` on `127.0.0.1:4100`. - `node docs/quality/25g_screenshots/verify-phase22g.cjs` - initial sandbox run failed on macOS MachPort permission; approved outside-sandbox run passed.

### 26 — Phase 23A - AI Provider Router Foundation Report

- Source report: `archive/phase-reports/26_ai_provider_router_foundation_report.md`
- Scope: - Added a backend-only AI Provider Router foundation for Google/Gemini/Vertex, Azure OpenAI, and AWS Bedrock. - Preserved existing Google/Gemini/Vertex behavior as the safe default. - Added Azure OpenAI adapter behind backend config and deployment env names. - Added AWS Bedrock adapter shell with safe unavailable diagnostics because no Bedrock Runtime SDK dependency exists in this repo yet. - Added backend-only provider health diagnostics. - Added an optional provider smoke script that is never run on startup or build. - Added internal provider-router documentation and env placeholders. Out of scope: frontend UI redesign, frontend provider logic, live provider credential setup, Google integr...
- Changed/created files summary:
  - `.env.example`
  - `package.json`
  - `backend/package.json`
  - `backend/src/app.ts`
  - `backend/src/config.ts`
  - `backend/src/routes/aiProviders.routes.ts`
  - `backend/src/scripts/aiProviderSmoke.ts`
  - `backend/src/services/ai/core.ts`
  - `backend/src/services/ai/providerRouter.ts`
  - `backend/src/services/ai/providerTypes.ts`
  - ...
- Known risks: - Azure structured output currently requests JSON object mode but does not enforce arbitrary JSON schema guarantees. - AWS Bedrock is a safe adapter shell only until the Bedrock Runtime SDK and model-specific payload mapping are added. - JSON repair still uses the existing Google/Gemini repair path if a provider returns malformed JSON. This preserves current behavior but means Azure/AWS malformed JSON repair is not provider-local yet. - `AI_PROVIDER_MODE=azure_first` can route eligible tasks to ...
- Deferred: - Live Azure credential smoke test. - Live AWS Bedrock implementation with SDK dependency and Converse-style request mapping. - Strong schema enforcement for structured tasks. - Optional system health center integration for safe provider booleans. - Per-task admin controls beyond env-based routing.
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed.

### 26 — Phase 26 Report - GitHub Publication Preflight

- Source report: `archive/phase-reports/26_github_publication_preflight_report.md`
- Scope: Prepared the local InoLead project for safe Git/GitHub publication.
- Changed/created files summary:
  - `.gitignore`
  - `docs/quality/26_github_publication_preflight_report.md`
- Commands: | Command | Result | | --- | --- | | `npm run lint:structure` | Pass | | `npm run typecheck` | Pass | | `npm run check` | Pass | | `npm run build` | Pass |

### 27 — Phase 23B - Azure Content Quality and Message Routing Report

- Source report: `archive/phase-reports/27_azure_content_quality_message_routing_report.md`
- Scope: - Routed selected explicit review/message tasks through the Phase 23A AI Provider Router. - Kept Google/Gemini/Vertex as default with `AI_PROVIDER_MODE=google_only`. - Limited Azure-first routing to Content Quality AI Review and review-first message generation tasks. - Preserved Google routing for lead discovery, search-heavy workflows, B3, proposal, meeting prep, and other out-of-scope tasks. - Added safe malformed-JSON handling for Azure structured responses so router fallback can occur before UI-facing parsing. Out of scope: AWS Bedrock live implementation, frontend provider UI, migrations, Google integration changes, broad AI feature work, and any auto-send or auto-apply behavior.
- Changed/created files summary:
  - `backend/src/services/ai/tasks.ts`
  - `backend/src/services/ai/providerRouter.ts`
  - `backend/src/services/ai/core.ts`
  - `backend/src/services/ai/providers/azureOpenAIProvider.ts`
  - `docs/ai-provider-router.md`
  - `docs/quality/27_azure_content_quality_message_routing_report.md`
- Known risks: - Azure structured output is requested through JSON-object response format, but arbitrary schema guarantees remain deferred. - JSON repair still uses the existing Google repair path after router output. Azure malformed JSON is now detected earlier for structured responses so fallback can occur before repair where policy allows. - Live Azure behavior was not validated because Azure config was unavailable and no explicit live-call approval was given.
- Deferred: - Live Azure smoke tests for `content_quality_review` and `message_draft` after explicit approval and configured credentials. - Per-task observability of selected provider in internal logs without exposing secrets. - Strong schema enforcement for structured Azure tasks. - AWS Bedrock live implementation.
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed.

### 27B — Phase 23B-L - Live Azure Provider Smoke and Diagnostics Report

- Source report: `archive/phase-reports/27b_live_azure_provider_smoke_report.md`
- Scope: - Ran backend-only provider diagnostics for the Phase 23B Azure routing path. - Ran explicit Azure smoke commands for `content_quality_review` and `message_draft`. - Verified Azure unavailable behavior remains safe when required backend environment names are not loaded. - Verified live Azure smoke success for `content_quality_review` and `message_draft` after local Azure env values were present. - Added backend-only support for Azure OpenAI Responses API endpoints while preserving the existing chat completions path. - Tightened provider error sanitization so provider/network failures do not echo endpoints, URLs, or secret-shaped values. Out of scope: frontend UI, AWS live adapter work, B3/pr...
- Changed/created files summary:
  - `backend/src/services/ai/providers/azureOpenAIProvider.ts`
  - `backend/src/services/ai/providerRouter.ts`
  - `backend/src/scripts/aiProviderSmoke.ts`
  - `docs/quality/27b_live_azure_provider_smoke_report.md`
- Known risks: - The Azure key was visible in the user-provided IDE selection text during the session. It should be rotated/regenerated in Azure after testing. - The Responses API path was verified by smoke tests, but deeper structured schema guarantees remain deferred from Phase 23A.
- Deferred: - AWS Bedrock Runtime SDK wiring and live smoke. - B3/proposal provider routing. - Frontend diagnostics UI, if ever needed, behind backend-safe redaction.
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed. - Backend-only provider diagnostics - passed with safe unavailable Azure status. - `AI_PROVIDER_MODE=azure_first` policy diagnostic - passed after rerun outside sandbox because `tsx` IPC pipe creation was blocked by the macOS sandbox. - Azure smoke for `content_quality_review` - initially safe unavailable, then passed after local env presence and Responses endpoint support...

### 28 — Phase 23C - Azure Proposal and B3 Routing Report

- Source report: `archive/phase-reports/28_azure_proposal_b3_routing_report.md`
- Scope: - Routed `b3_synthesis` Azure-first with Google fallback when `AI_PROVIDER_MODE=azure_first`. - Routed `proposal_draft` Azure-first with Google fallback when `AI_PROVIDER_MODE=azure_first`. - Kept `google_only` behavior as Google-only. - Kept lead discovery, search-heavy workflows, proposal review, AWS live work, Google integrations, frontend provider UI, migrations, and SQLite data out of scope. - Preserved review-first B3 and proposal workflows: generation remains explicit, drafts remain reviewable/editable, and apply/export/send remain explicit.
- Changed/created files summary:
  - `backend/src/services/ai/tasks.ts`
  - `backend/src/services/ai/core.ts`
  - `backend/src/services/ai/aiClient.ts`
  - `backend/src/services/salesArtifacts.service.ts`
  - `backend/src/routes/salesArtifacts.routes.ts`
  - `docs/ai-provider-router.md`
  - `docs/quality/28_azure_proposal_b3_routing_report.md`
- Known risks: - Azure structured output still relies on JSON-object style prompting/response options; arbitrary schema enforcement remains deferred. - Proposal draft generation now depends on live provider availability for proposal-type artifacts. Router fallback covers Azure-to-Google in `azure_first`, but if all providers fail, draft generation fails with a safe error instead of silently using deterministic local content. - The Azure key was previously visible in the user-provided IDE selection text during ...
- Deferred: - AWS Bedrock Runtime SDK wiring and live smoke. - Proposal review / long-form review routing. - Presentation/deck AI generation beyond the existing deterministic draft path. - Strong structured schema enforcement. - Frontend provider diagnostics UI, if ever needed, behind backend-safe redaction.
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed. - `AI_PROVIDER_MODE=azure_first` policy diagnostic - passed after rerun outside sandbox because `tsx` IPC pipe creation was blocked by the macOS sandbox. - `npm run ai:smoke -- --provider azure --task b3_synthesis` - passed. - `npm run ai:smoke -- --provider azure --task proposal_draft` - passed.

### 29 — Phase 23D - AWS Bedrock Reviewer and Fallback Foundation Report

- Source report: `archive/phase-reports/29_aws_bedrock_reviewer_fallback_report.md`
- Scope: - Implemented a backend-only live AWS Bedrock Runtime provider behind the existing AI Provider Router. - Focused AWS routing on explicit reviewer/critique tasks only. - Added backend-only `b3_critique` task support for smoke/dev validation; no frontend UI was added. - Kept Google/Gemini/Vertex and Azure OpenAI behavior intact. - Kept lead discovery, normal message generation, B3 synthesis, and proposal draft away from AWS. Out of scope: frontend provider UI, AWS account/credential management, migrations, SQLite changes, Google integration changes, Google Docs/Slides/Drive mutations, and `legacy-pages.tsx`.
- Changed/created files summary:
  - `.env.example`
  - `backend/package.json`
  - `package-lock.json`
  - `backend/src/services/ai/providers/awsBedrockProvider.ts`
  - `backend/src/services/ai/providerTypes.ts`
  - `backend/src/services/ai/tasks.ts`
  - `backend/src/services/ai/providerRouter.ts`
  - `docs/ai-provider-router.md`
  - `docs/quality/29_aws_bedrock_reviewer_fallback_report.md`
- Known risks: - Live AWS credentials/config were present enough for availability diagnostics, but Bedrock returned `Operation not allowed` for the tested Converse calls. This is documented as a provider validation/model-operation issue, likely requiring model access, model id, region, or operation compatibility review in AWS. - Structured AWS output is prompt-directed in this phase; stronger schema guarantees remain deferred. - `b3_critique` exists as a backend/smoke task only and has no product UI entry.
- Deferred: - Resolve AWS Bedrock `Operation not allowed` by checking model access, region, model id, and Converse support in AWS. - Add explicit proposal review UI only if it remains review-only and non-mutating. - Add explicit B3 critique UI only if it does not overwrite or apply changes automatically. - Strong structured schema enforcement for AWS responses. - AWS fallback generation remains deferred.
- Commands: - `npm install @aws-sdk/client-bedrock-runtime --workspace backend` - first sandbox attempt failed on registry DNS; approved outside-sandbox retry passed. - AWS diagnostics - passed with safe availability output. - `npm run ai:smoke -- --provider aws --task proposal_review` - safe provider validation error, no secret output. - `npm run ai:smoke -- --provider aws --task long_form_review` - safe provider validation error, no secret output. - `npm run ai:smoke -- --provider aws --task b3_critique` ...

### 29B — Phase 23D-L - AWS Bedrock Live Smoke Compatibility Report

- Source report: `archive/phase-reports/29b_aws_bedrock_live_smoke_fix_report.md`
- Scope: - Investigated the AWS Bedrock `Operation not allowed` failure from Phase 23D. - Added backend-only Bedrock control-plane diagnostics support through the AWS SDK. - Added safer AWS runtime model resolution for inference-profile-only models. - Re-ran explicit live AWS smoke tests for `proposal_review`, `long_form_review`, and `b3_critique`. Out of scope: frontend UI/provider logic, Azure routing changes, Google routing changes, migrations, SQLite data, Google integrations, and `frontend/src/pages/legacy-pages.tsx`.
- Changed/created files summary:
  - `backend/src/services/ai/providers/awsBedrockProvider.ts`
  - `backend/package.json`
  - `package-lock.json`
  - `docs/quality/29b_aws_bedrock_live_smoke_fix_report.md`
- Known risks: - AWS reviewer tasks remain unavailable in live smoke until the Bedrock account/region/model access issue is corrected. - Same-family profile fallback is intentionally limited, but failed candidates can make AWS validation attempts slower before returning the safe error. - The current local provider mode is loaded from backend local environment; command-line overrides can be superseded by the existing config loader's `.env.local` override behavior.
- Deferred: - AWS console-side model access correction for the selected region/account/profile. - Re-running the three AWS smoke tests after Bedrock access is fixed. - Tightening AWS runtime candidate selection once the exact working inference profile pattern is known. - Any frontend diagnostics UI, if ever needed, behind backend-safe redaction only.
- Commands: - `npm run lint:structure` - passed. - `npm run typecheck` - passed. - `npm run check` - passed. - `npm run build` - passed. - Safe AWS CLI identity/model metadata diagnostics - identity and metadata checks succeeded, with no account/model ids printed. - Safe AWS profile family/count diagnostics - completed without printing model/profile ids. - Live AWS smoke for `proposal_review` - failed safely with sanitized `Operation not allowed`. - Live AWS smoke for `long_form_review` - failed safely with...
