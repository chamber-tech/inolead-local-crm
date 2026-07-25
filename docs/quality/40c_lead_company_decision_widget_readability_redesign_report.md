# Phase 40C — Lead/Company Decision Widget IA and Readability Redesign

Date: 2026-07-13
Status: Complete

## Objective

Phase 40B repaired the page shell, scale, and overflow regressions, but the primary Lead and Company intelligence surfaces still depended on long prose previews and visual clipping. Phase 40C replaces that presentation model with deterministic, decision-oriented widgets that render either a complete short sentence, two to four complete bullets, or an explicit review state.

## Rendering strategy

- Added a shared `widgetPreview` renderer for intelligence values.
- A usable value is shown as one complete sentence or a short list of complete bullets.
- The renderer never creates an ellipsis-based primary preview.
- Empty, raw-like, unstructured, legacy mixed-language, or Persian/Arabic-script values produce a clean `Needs review` state with a reason.
- Full-detail views retain the complete normalized text rather than an arbitrarily truncated excerpt.
- Rendering is deterministic and local. No AI request is triggered on render, page load, or keystroke.
- Existing explicit review/refresh actions remain user initiated.

## Lead redesign

- Lead Decision Brief keeps the next action dominant and presents supporting fields as complete copy or review states.
- P3 is now an eight-slot decision board: persona summary, role relevance, likely priorities, communication style, recommended angle, do/avoid, next best action, and evidence/confidence.
- Lead InoFit is now a six-widget decision map focused on offer path, rationale, implementation, risks, next action, and proof.
- Reused Company B3 on the Lead page is now a six-widget company decision board.
- Outreach and evidence summaries no longer depend on line-clamped prose.
- The right rail remains secondary to the primary decision workflow.

## Company redesign

- Company Entry Brief presents the next company action first, followed by complete opportunity, entry-person, entry-strategy, offer, and avoid guidance.
- Company B3 is organized into six decision widgets for business context, complexity, bottlenecks, opportunity, capability match, and next action.
- Company InoFit is organized into six widgets for offer path, fit, implementation, risk, next action, and proof.
- Account intelligence previews use the same complete-copy/review-state contract.
- Existing review actions remain explicit; no automatic generation was introduced.

## Files changed in Phase 40C

- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/company-intelligence.css`
- `docs/quality/screenshots/40c-lead-profile-desktop.png`
- `docs/quality/screenshots/40c-widget-readability.png`
- `docs/quality/screenshots/40c-company-profile-desktop.png`
- `docs/quality/40c_lead_company_decision_widget_readability_redesign_report.md`

The pre-existing Phase 40A/40B worktree changes were preserved. No backend, database, migration, secret, or legacy-page file was changed for Phase 40C.

## Required command verification

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS — structure lint passed |
| `npm run typecheck` | PASS — backend TypeScript check and frontend production build passed |
| `npm run check` | PASS — backend check and frontend production build passed |
| `npm run build` | PASS — backend and frontend production builds passed |
| `git diff --check` | PASS |

Frontend production builds transformed 1,694 modules successfully.

## Browser verification

Verified in the local in-app browser at the desktop layout against:

- Lead: Mohammed Jaber Al Lawati
- Company: National Bank of Oman

Lead checks:

- 8 P3 decision widgets rendered.
- 6 Lead InoFit widgets rendered.
- 6 reused Company B3 widgets rendered.
- No ellipsis character, raw JSON, or `[object Object]` appeared in the inspected primary widget regions.
- Document width matched the viewport width; no horizontal overflow was present.
- 19 fields correctly fell back to explicit review states because the stored intelligence was missing, legacy, or mixed-language.

Company checks:

- 12 Company B3/InoFit widgets rendered.
- Entry Brief used complete copy or review states.
- No ellipsis character, raw JSON, or `[object Object]` appeared in the inspected primary widget regions.
- Document width matched the viewport width; no horizontal overflow was present.
- 12 fields correctly fell back to explicit review states.

## Screenshots

- `docs/quality/screenshots/40c-lead-profile-desktop.png`
- `docs/quality/screenshots/40c-widget-readability.png`
- `docs/quality/screenshots/40c-company-profile-desktop.png`

## Risks and deferred work

- Existing legacy intelligence may surface many review states until a user explicitly refreshes or reviews it. This is intentional: incomplete or mixed-language content is not presented as decision-ready guidance.
- Phase 40C does not rewrite stored intelligence or introduce a migration.
- Phase 40C does not change generation prompts, AI provider behavior, or quality-gate policy.
- The primary acceptance scope was the Lead and Company decision surfaces; unrelated secondary cards retain their existing behavior unless they reuse the new renderer.

## Safety confirmation

- `WebAdress` was not renamed.
- SQLite data was not reset, deleted, or migrated.
- `.env.local` was not inspected or exposed.
- No token or secret was sent to the frontend.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No AI-on-load, AI-on-keystroke, auto-send, or external mutation behavior was added.
