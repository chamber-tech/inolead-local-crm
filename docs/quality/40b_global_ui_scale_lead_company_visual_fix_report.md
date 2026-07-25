# Phase 40B — Global UI Scale Lockdown and Lead/Company Visual Fix

Date: 2026-07-13

## Scope

- Corrected the global shell width, padding, sticky-header scale, and content containment before further profile work.
- Corrected the Settings three-rail layout so it remains inside the available workspace at the required desktop widths.
- Reworked Lead Profile and Company Profile into decision-first CRM cockpits with bounded supporting content.
- Kept the phase frontend-only. No backend, database, migration, provider-routing, lifecycle, audit, or Google integration behavior was changed.

## Why Phase 40A Was Not Sufficient

Phase 40A improved several profile-local rules but did not correct the shell or Settings geometry. The global shell still reserved a 226px sidebar plus generous outer spacing, the workspace did not have an explicit viewport-width bound, and Settings retained fixed 270px and 320px rails with a 24–34px heading scale. Phase 40A also placed completion/status content before the primary intelligence cockpit and reduced some supporting text to 9–10px, so the profiles were denser without becoming sufficiently decision-first or comfortably readable.

Phase 40B treats Phase 40A as visually failed and corrects or overrides those choices.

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
- `docs/quality/40a_lead_company_visual_regression_fix_report.md`
- `frontend/src/app/App.tsx`
- `frontend/src/components/layout/AppShell.tsx`
- `frontend/src/components/layout/CommandBar.tsx`
- `frontend/src/components/leads/LeadProfileHeader.tsx`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/components/companies/CompanyHero.tsx`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/pages/SettingsHealthPage.tsx`
- `frontend/src/styles/base.css`
- `frontend/src/styles/layout.css`
- `frontend/src/styles/pages.css`
- `frontend/src/styles/premium-shell.css`
- `frontend/src/styles/premium-primitives.css`
- `frontend/src/styles/premium-intelligence.css`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/styles/settings-health.css`

## Files Changed

The current corrective worktree includes the Phase 40A profile changes plus Phase 40B corrections in:

- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/premium-shell.css`
- `frontend/src/styles/settings-health.css`
- `docs/quality/40b_global_ui_scale_lead_company_visual_fix_report.md`
- `docs/quality/screenshots/40b-lead-profile-1440x900.png`
- `docs/quality/screenshots/40b-company-profile-1440x900.png`
- `docs/quality/screenshots/40b-settings-1440x900.png`

## Global Scale and Layout Fixes

- Reduced the full desktop sidebar from 226px to 196px and tightened shell padding/gaps from the broad token spacing to an 8px desktop frame.
- Reduced sidebar brand, navigation, and command-control height while retaining readable 12–14px hierarchy.
- Added an explicit workspace viewport bound, `min-width: 0`, and clipped only unintended horizontal overflow at the shell/workspace boundary.
- Removed the 1580px content assumption and made the page main area fill only the available workspace width.
- Reduced the sticky command bar to a 50px CRM header with more flexible grid columns.
- Added direct-child containment so page grids cannot expand the shell.
- Reduced the Settings hero to a 20–23px title and a compact 84px minimum height.
- Replaced the Settings 270px/main/320px grid with bounded 190–210px and 220–260px rails plus a true `minmax(0, 1fr)` detail area.
- Added `min-width: 0`, ellipsis, and wrapping at the correct Settings grid/fact boundaries.
- Reduced Settings category rows, fact tiles, detail headings, and padding while keeping body content at 11–12px.

## Lead Profile Visual Fixes

- The compact identity hero remains 21px at the page-title level, with score, priority, status, company, and actions visible without a large marketing hero.
- Lead Decision Brief is the first primary decision surface. Next Action spans the full brief width with a stronger blue decision treatment; Best Angle, Say This, Avoid This, Asset Needed, and Why This Lead remain compact supporting cells.
- Moved P3 and the intelligence cockpit ahead of completion/audit blocks so actionable intelligence appears in the first 900px viewport.
- Expanded the P3 preview to eight named operational sections: Summary, Role Relevance, Likely Priorities, Communication Style, Recommended Angle, Do/Avoid, Next Best Action, and Evidence/Confidence.
- Uses a three-column P3 grid at wide desktop widths and safe collapse rules at narrower widths.
- Lead Entry InoFit and reused Company B3 retain named structured cards, clamped previews, and explicit full-detail actions.
- The outreach playbook remains in the right rail, with its message clamped to five lines so it does not dominate the profile.
- Timeline, source evidence, facts, audit, and completion remain secondary and below or beside the decision content.

## Company Profile Visual Fixes

- The account hero is 21px and 94px high in the inspected populated profile.
- Company Entry Brief is the main decision surface. Next Company Action spans the brief width; Main Opportunity, Best Entry Person, Entry Strategy, What to Offer, and What Not to Offer remain supporting decision cells.
- Moved completion/audit content below the actual relationship and intelligence cockpit.
- Reduced the relationship preview from six rows to four visible contacts and added a concise remaining-contact note.
- B3 and Company InoFit now use full-width structured modules inside the main cockpit rather than competing as narrow half-width text boxes.
- Company intelligence cards use bounded three-column sections at wide desktop widths and safe two/one-column collapse rules.
- Contact discovery, recent timeline, and evidence remain a contained right rail.

## Command Results

| Command | Result |
| --- | --- |
| `git diff --check` before validation | PASS |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |
| `git diff --check` after validation | PASS |

Frontend builds transformed 1,694 modules.

## Browser and Screenshot Verification Status

Visual verification was performed in the Codex in-app browser against the running local application with populated local Lead and Company records.

The browser runtime applies a 0.33 device-pixel ratio to explicit viewport overrides. The requested 1440×900 surface therefore reported a 1439×900 CSS viewport after runtime rounding, while the saved PNG bitmap is 475×297 physical pixels. Layout and overflow checks used the reported CSS viewport dimensions; the saved bitmaps document the visible composition.

Verified pages:

- Lead Profile, populated record, 1439×900 CSS viewport: no horizontal overflow; page right edge and action rail remained inside 1439px; P3 began at 476px and all eight structured cards rendered.
- Company Profile, populated account, 1439×900 CSS viewport: no horizontal overflow; account rail remained inside the viewport; relationship map reduced to 254px; the B3/InoFit artifact area began at 788px and was visible in the first viewport.
- Settings, 1439×900 CSS viewport: no horizontal overflow; the full category/detail/summary grid ended at 1427px.
- Settings, Lead Profile, and Company Profile at 1366×766 CSS viewport (runtime equivalent of requested 1366×768): no horizontal overflow and right rails stayed inside the viewport.
- Settings, Lead Profile, and Company Profile at 1278×800 CSS viewport (runtime equivalent of requested 1280×800): no horizontal overflow and right rails stayed inside the viewport.

Screenshots:

- `docs/quality/screenshots/40b-lead-profile-1440x900.png`
- `docs/quality/screenshots/40b-company-profile-1440x900.png`
- `docs/quality/screenshots/40b-settings-1440x900.png`

## Manual QA Checklist

1. Open a populated Lead Profile at normal browser zoom and confirm the header and action strip remain compact.
2. Confirm Next Action is the strongest Lead Decision Brief cell.
3. Confirm the eight P3 sections are named, readable, and clamped with View Full P3 available.
4. Confirm Lead Entry InoFit and Company B3 show structured cards rather than raw text/JSON.
5. Confirm outreach remains in the right rail and does not push P3 below the first viewport.
6. Open a populated Company Profile and confirm Next Company Action is the strongest entry-brief cell.
7. Confirm four relationship contacts appear with a remaining-contact count when applicable.
8. Confirm B3 and Company InoFit use full-width structured modules and explicit View Full actions.
9. Confirm contact discovery, timeline, and source evidence remain inside the right rail.
10. Open Settings and confirm category, detail, and summary rails are fully visible at 1440×900, 1366×768, and 1280×800.
11. Confirm no horizontal page scrollbar at normal browser zoom.
12. Confirm AI generation/review remains explicit and no action runs on page load or keystroke.

## Safety Verification

- No backend file or API contract was changed.
- No migration was added and no SQLite data was reset, deleted, or modified.
- `.env.local` was not opened, inspected, printed, copied, summarized, or exposed.
- `WebAdress` was not renamed or modified.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- Modal/drawer focus behavior from Phase 35B was not changed.
- No AI-on-load, AI-on-keystroke, automatic overwrite, or auto-send behavior was added.
- LinkedIn and WhatsApp remain copy-only.
- Gmail and Google Calendar/Meet/Docs/Slides/Drive mutation behavior was not changed.
- No raw JSON renderer or `[object Object]` output path was added.
- Generated content remains reviewable and full intelligence remains explicitly expandable.

## Known Risks

- The in-app browser's 0.33 device-pixel ratio produces lower-resolution saved PNGs than the CSS viewport used for layout verification.
- Historical mixed-language cached intelligence remains visible as historical data; it is structured and clamped but is not translated or regenerated by this phase.
- Exceptionally long unbroken names and legacy evidence strings are contained with wrapping/ellipsis, but should continue to be checked with unusual real records.

## Deferred Items

- Backend intelligence normalization or historical-content migration.
- Translation/regeneration of historical mixed-language intelligence.
- Mobile-specific redesign beyond safe single-column collapse.
- Broader redesign of Dashboard, Conversations, Meetings, Proposals, or Audit.
- Print/export layout changes.
