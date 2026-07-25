# Phase 40A - Lead and Company Visual Regression Fix

Date: 2026-07-13

## Scope

- Corrected the visible Lead Profile and Company Profile scale, density, layout, and intelligence presentation after the Phase 39 structured renderer work.
- Kept the phase frontend-only and limited to current profile components, cached-intelligence display helpers, and page-specific styles.
- Preserved all existing profile workflows, explicit AI actions, review/apply behavior, drawers, modals, and backend contracts.
- No commit or push was performed.

## Files Inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- `docs/quality/35b_modal_focus_reply_persistence_hotfix_report.md`
- `docs/quality/36_engagement_lifecycle_foundation_report.md`
- `docs/quality/37_audit_detect_to_fix_lifecycle_report.md`
- `docs/quality/38_lead_automation_draft_runs_manual_entry_report.md`
- `docs/quality/39_english_first_intelligence_schema_renderer_report.md`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/components/leads/LeadProfileHeader.tsx`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/components/companies/CompanyHero.tsx`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/components/intelligence/IntelligenceCompletionStack.tsx`
- `frontend/src/components/intelligence/Deck.tsx`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/styles/premium-primitives.css`
- `frontend/src/styles/premium-intelligence.css`

## Files Changed

- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/company-intelligence.css`
- `docs/quality/40a_lead_company_visual_regression_fix_report.md`

## Visual Problems Addressed

### Shared profile direction

- Reduced desktop entity titles to 22px, card titles to 14px, supporting copy to 10-12px, and page/card gaps to an 8px compact rhythm.
- Reduced card padding, action bars, chips, avatars, relationship rows, and metadata to match a dense desktop CRM workspace.
- Added strict `min-width: 0` containment to nested page, cockpit, rail, and artifact grids to prevent long cached content from forcing horizontal overflow.
- Made the first next-action cell visually distinct in both decision briefs.
- Reordered both decision briefs so the next action appears first, followed by the best angle/opportunity and risk guidance.
- Collapsed verbose legacy confidence payloads to a small `Legacy cache` badge instead of allowing them to enlarge the brief header.
- Added `dir="auto"` to cached intelligence and message preview text that can legitimately contain mixed-language historical content.
- Preserved full-detail modals while clamping compact preview text.

### Lead Profile

- Replaced the former coupled asymmetric row and detached full-width timeline with independent main and action-rail stacks.
- Main stack now keeps P3, Lead Entry InoFit, Lead Timeline, and the applicable B3 snapshot together without the outreach card determining their vertical position.
- Action rail now keeps Outreach Playbook, related contacts, and source evidence together.
- Replaced the P3 horizontal deck with a compact two-column structured widget focused on recommended angle, communication style, priorities, avoid guidance, next action, and confidence.
- Reduced the outreach preview and removed the oversized raw-message appearance while preserving copy, improve, mark-sent, and mark-replied actions.
- Kept Lead Entry InoFit and B3 as compact structured widgets with highlighted primary insights and View Full actions.

### Company Profile

- Replaced five successive full-width layout zones with a decision row, one operational row, and a contained main/rail cockpit.
- Main stack now contains the relationship map and a bounded B3/Company InoFit artifact grid.
- Right rail now contains contact discovery, recent account timeline, and the compact source-evidence launcher.
- Replaced the Company B3 horizontal deck with a structured compact widget consistent with Company InoFit.
- Removed the timeline's inner scrolling; the compact preview shows recent events and expands explicitly.
- Reduced contact discovery and relationship row density while keeping copy-search, add-lead, and profile navigation actions.

## Before / After Verification Notes

Before source inspection showed:

- 24-40px responsive hero titles and 64-66px identity marks.
- six equally weighted brief cells with no obvious primary next action.
- horizontal Deck components for P3 and Company B3.
- five separate Company Profile layout zones and a detached Lead Timeline/B3 flow.
- timeline content with an internal overflow container.
- long message and intelligence previews with generous card spacing.

After source/build verification shows:

- compact page-specific typography and spacing rules are active in the generated frontend bundle.
- next action is first and visually highlighted on both profiles.
- P3, B3, Lead Entry InoFit, and Company InoFit use bounded structured grids with clamped previews.
- both profiles use nested grids with explicit `min-width: 0` containment and collapse to one column at narrower widths.
- source evidence and timelines are secondary compact surfaces rather than dominant page sections.
- active profile components contain no `JSON.stringify`, raw JSON renderer, or `[object Object]` display path.

The in-app browser workflow was loaded and attempted during initial verification. Browser discovery returned an empty target list, so a real 1440x900 screenshot and pixel-level acceptance could not be completed in this session. Visual acceptance remains pending and is not claimed complete solely from build results.

### Manual QA Checklist

1. Open a populated Lead Profile at 1440x900 and normal browser zoom.
2. Confirm the lead hero is compact and score, priority, status, and primary actions remain readable.
3. Confirm Next action is the strongest Decision Brief cell and no confidence badge expands the header.
4. Confirm P3 and Lead Entry InoFit render as compact structured widgets with no raw JSON or `[object Object]`.
5. Confirm Outreach, Related Leads, and Source Evidence form a stable right rail and do not push the Lead Timeline down.
6. Confirm the page has no horizontal scrollbar and full-detail P3/B3/InoFit actions still open reviewable content.
7. Open a populated Company Profile at 1440x900 and normal browser zoom.
8. Confirm the Company Entry Brief makes Next company action obvious and the account hero remains compact.
9. Confirm Relationship Map and B3/Company InoFit fit inside the main column without overflow.
10. Confirm Contact Discovery, Timeline, and Source Evidence remain secondary compact rail surfaces.
11. Expand the Company Timeline and open full B3/InoFit to verify explicit expansion works without nested default scrolling.
12. Confirm Generate/Review actions remain user-triggered and no AI runs on page load or while typing.

## Command Results

- `npm run lint:structure` - PASS.
- `npm run typecheck` - PASS.
- `npm run check` - PASS.
- `npm run build` - PASS.
- `git diff --check` - PASS.
- Active-profile search for `JSON.stringify` and `[object Object]` - PASS, no matches.
- Frontend production build transformed 1,694 modules.

## Safety Verification

- No backend file, API contract, provider routing, lifecycle logic, audit logic, migration, or SQLite data was changed.
- `.env.local` was not inspected, printed, copied, summarized, or exposed.
- `WebAdress` was not renamed or touched.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No token or secret was exposed to frontend code.
- No AI-on-load, AI-on-keystroke, automatic regeneration, overwrite, or auto-send behavior was added.
- LinkedIn and WhatsApp remain copy-only.
- Gmail and Google Calendar/Meet/Docs/Slides/Drive mutation behavior was not changed.
- Generated B3 and message content remains behind existing explicit review/apply actions.
- No commit or push was performed.

## Known Risks

- Final screenshot-level verification at 1440x900 is pending because no in-app browser target was available.
- Historical intelligence with unusually long unbroken tokens or uncommon legacy headings still requires manual viewport inspection, although containment and readable fallbacks are present.
- The compact 10-12px supporting type should be checked against the user's display scaling and accessibility preference at normal zoom.

## Deferred Items

- Any backend intelligence normalization or historical-content migration.
- Translation or regeneration of mixed-language cached intelligence.
- Broader mobile redesign beyond preserving the existing single-column collapse.
- Conversation Workspace, Meetings, Proposals, Dashboard, Settings, Audit, print, and export redesign work.
