# Phase 39 — English-First Intelligence Schema and Structured Renderer

## Scope

Phase 39 normalizes AI/intelligence output behavior across Lead Profile, Company Profile, and Conversation Context without redesigning those pages. The phase adds shared structured render helpers, English-first prompt guidance for new intelligence generation, safer content-quality checks, and curated render paths that avoid raw JSON and `[object Object]`.

Out of scope: full Lead/Profile redesign, Company/Profile redesign, print/PDF export redesign, AI provider routing changes, AWS smoke tests, Proposal Studio expansion, and `frontend/src/pages/legacy-pages.tsx`.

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
- `docs/quality/38_lead_automation_draft_runs_manual_entry_report.md`
- `docs/quality/archive/phase-reports/13_lead_profile_redesign_report.md`
- `docs/quality/archive/phase-reports/14_company_intelligence_ui_report.md`
- `docs/quality/archive/phase-reports/17_conversation_outreach_workspace_report.md`
- `docs/quality/archive/phase-reports/17b_content_quality_gate_foundation_report.md`
- `docs/quality/archive/phase-reports/25f_companies_company_profile_b3_contact_discovery_report.md`
- `docs/quality/archive/phase-reports/25g_content_quality_actions_and_message_improvement_report.md`
- `docs/quality/archive/phase-reports/28_azure_proposal_b3_routing_report.md`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `backend/src/services/contentQuality.service.ts`
- `backend/src/services/accountAutomation.service.ts`
- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/messages/ConversationContextRail.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/styles/conversation-workspace.css`

## Files changed

- `backend/src/services/ai/core.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/components/messages/ConversationContextRail.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/styles/conversation-workspace.css`
- `docs/quality/39_english_first_intelligence_schema_renderer_report.md`

## Existing intelligence rendering model found in source

- Lead Profile already used cached intelligence only and did not call AI on load.
- P3, B3, and InoFit rendering mostly passed strings through `sections(...)`, which split Markdown headings when present and otherwise showed a generic summary.
- `plain(...)` and `short(...)` converted arbitrary values with `String(value)`, which could render object content as `[object Object]`.
- Company B3 and Company InoFit panels used generic heading extraction and did not enforce a shared field contract.
- Conversation context showed two freeform summaries from P3/B3/InoFit fields and did not expose the requested current stage, risks, tone, missing intelligence, and next action sections.
- Content Quality already blocked empty content, raw JSON, and `[object Object]`, but did not yet flag mixed-language intelligence or overlong unstructured intelligence.
- Backend generation already used Phase 35A provider router tasks through `runAiTask(...)`; no direct provider-routing change was needed.

## Final English-first contract

New intelligence generation prompts now state that user-facing intelligence should be written in professional English and should not randomly mix Persian and English unless translation is explicitly requested or supplied by the user.

This was applied to:

- lead discovery / analyze lead output
- PDF P3 research
- existing lead P3 research
- B3 synthesis
- InoFit opportunity generation

Historical Persian or mixed-language content is not migrated or overwritten. Renderers remain tolerant of legacy text.

## Structured schema/types added or normalized

Added shared frontend types/helpers in `frontend/src/components/leads/lead-display.ts`:

- `IntelligenceKind`
- `IntelligenceSection`
- `intelligenceSections(...)`

Supported section schemas:

- `leadP3`
- `companyB3`
- `leadInofit`
- `companyInofit`
- `conversationContext`

The helper:

- parses JSON strings when safe;
- renders objects as named sections instead of `[object Object]`;
- maps legacy headings into normalized section labels through aliases;
- falls back to curated sections for legacy unstructured text;
- returns safe empty-state text when no content exists.

## Lead P3 rendering behavior

- P3 carousel now uses `intelligenceSections(text, "leadP3")`.
- Full P3 modal uses the structured Lead P3 schema.
- Expected P3 sections include executive summary, role relevance, likely priorities, communication style, recommended angle, do/avoid guidance, next action, and evidence confidence.
- Legacy P3 text is parsed best-effort and still rendered as readable cards.

## Company B3 rendering behavior

- Company Profile B3 carousel now uses `intelligenceSections(..., "companyB3")`.
- Lead Profile reused/legacy B3 panel also uses the Company B3 schema.
- Full Company B3 modal renders normalized sections rather than raw generic blobs.
- Expected B3 sections include business context, complexity signals, bottlenecks, initiatives, buying committee hypothesis, opportunity hypothesis, recommended offer path, risks, next action, and evidence confidence.

## Lead Entry InoFit rendering behavior

- Lead Entry InoFit panel now uses `intelligenceSections(..., "leadInofit")`.
- Full Lead Entry InoFit modal uses the same schema.
- Expected sections include entry fit summary, why this lead, company need matched, offer angle, first message angle, required proof, risks, next action, and confidence.

## Company InoFit rendering behavior

- Company InoFit map now uses `intelligenceSections(..., "companyInofit")`.
- Full Company InoFit modal uses the same schema.
- Expected sections include fit summary, best offer path, business value, implementation path, decision risks, proof needed, next action, and confidence.

## Conversation Context rendering behavior

- Conversation context rail now derives a structured `conversationContext` object from existing cached lead/account fields.
- It renders current stage, why the lead matters, account context, best message angle, message risks, recommended tone, missing intelligence, and next best action.
- This is deterministic and does not call AI on page load.
- Missing P3/B3/InoFit/message content is surfaced as explicit missing-intelligence guidance.

## Content Quality integration

Updated deterministic quality checks for intelligence content types:

- `p3_profile`
- `b3_profile`
- `lead_inofit`
- `company_inofit`
- `decision_brief`
- `conversation_context`

New intelligence-specific checks:

- warns when Persian and English are mixed in intelligence content;
- suggests adding a clear next action when missing;
- warns when intelligence is long and unstructured.

Existing blocking checks for raw JSON and `[object Object]` remain in place.

## Command results

- `npm run lint:structure` — passed.
- `npm run typecheck` — passed.
- `npm run check` — passed.
- `npm run build` — passed.

## Manual/browser verification steps

Browser verification could not be completed in this Codex session because the in-app browser backend was unavailable. The browser connector reported `Browser is not available: iab`, and `agent.browsers.list()` returned `[]`.

Manual verification to run locally:

1. Open a Lead Profile with P3.
2. Confirm P3 renders as structured readable sections, not a raw blob.
3. Generate or preview new intelligence through an explicit action and confirm new user-facing intelligence is English-first.
4. Open Lead Entry InoFit and confirm it is readable and sectioned.
5. Open Company Profile with B3.
6. Confirm B3 renders as structured readable sections.
7. Open Company InoFit and confirm it is sectioned and actionable.
8. Open Conversations and check Lead + Account Context.
9. Confirm context shows current stage, message angle, risks, tone, missing intelligence, and next action.
10. Confirm missing content shows clear empty state/action text.
11. Confirm no raw JSON or `[object Object]` is visible.
12. Confirm no AI runs on page load or keystroke.
13. Confirm regenerate/edit actions remain explicit and review-first.

## Safety verification

- `frontend/src/pages/legacy-pages.tsx` was not changed.
- `.env.local` was not opened, inspected, printed, copied, summarized, or exposed.
- No secrets or tokens were exposed to frontend code.
- No SQLite migration was added.
- No SQLite data was reset, deleted, or destructively changed.
- `WebAdress` was not renamed or touched.
- No AI-on-page-load behavior was added.
- No AI-on-keystroke behavior was added.
- No auto-send behavior was added.
- No Gmail, Calendar, Meet, Docs, Slides, or Drive mutation was added.
- LinkedIn and WhatsApp remain copy/manual workflows.
- Generated content remains behind explicit review/apply/save actions.
- AI provider routing policy was not changed.

## Known risks

- Legacy intelligence with unusual headings may not perfectly map into every normalized section, but it now falls back to readable curated sections.
- The renderer normalizes display only; it does not migrate stored historical content.
- Mixed-language detection is heuristic and intentionally warning-only for intelligence content.
- Conversation Context is deterministic from cached fields; a future explicit AI summarizer could improve nuance, but must remain user-triggered.
- Browser verification is pending because the in-app browser surface was unavailable in this environment.

## Deferred items

- Full profile visual redesign.
- Print/PDF/export-specific structured layouts.
- Persistent normalized intelligence JSON columns.
- Full translation system.
- Dedicated review/edit editor for every intelligence section.
- AI-powered conversation context regeneration, if later added, behind explicit user action only.
