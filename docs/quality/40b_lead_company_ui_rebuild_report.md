# Phase 40B — Lead & Company Profile UI Rebuild

Date: 2026-07-13
Status: Complete

## Scope

This phase performs a focused UI architecture rebuild for the Lead Profile and Company Profile. It consolidates their decision-widget rendering into one shared primitive, reorders the main and lower contextual zones, and preserves the existing review-first workflows and cached intelligence behavior.

The work is limited to profile composition, shared widget presentation, layout hierarchy, responsive behavior, and scoped styling. It does not change backend services, database schema, AI routing, audit logic, conversations, meetings, proposals, or external integration behavior.

## Files changed

- `frontend/src/components/intelligence/DecisionBoard.tsx`
- `frontend/src/components/intelligence/index.ts`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/company-intelligence.css`
- `docs/quality/40b_lead_company_ui_rebuild_report.md`
- `docs/quality/screenshots/40b-lead-rebuild-1440.png`
- `docs/quality/screenshots/40b-lead-lower-context.png`
- `docs/quality/screenshots/40b-company-rebuild-1440.png`
- `docs/quality/screenshots/40b-company-lower-context.png`

## Layout decisions

### Shared page hierarchy

Both profiles now consistently follow this order:

1. Compact identity header and actions.
2. Decision hero / entry brief.
3. Main intelligence cockpit with a decision-board main column and support rail.
4. Lower contextual zone for timeline, relationships, reused intelligence, and quality context.
5. Full-detail modals and drawers remain secondary and user initiated.

### Lead Profile

- P3 and Lead InoFit remain the dominant main-column intelligence boards.
- Outreach, related leads, and evidence remain in the support rail.
- Lead Timeline and reused Company B3 were removed from the middle of the main intelligence flow.
- Timeline and Company B3 now form a dedicated `leadLowerContextGrid` below the primary cockpit.
- At wide desktop sizes this lower zone uses a balanced two-column layout; at 1024px it becomes a clean single-column sequence.
- Compact identity, decision brief, profile facts, company context, quality, and completion actions remain available.

### Company Profile

- Company Entry Brief and Account at a Glance remain the decision-first top zone.
- B3 and Company InoFit are now the primary main-column content rather than being visually preceded by the relationship list.
- Contact discovery, compact timeline, and evidence remain in the support rail.
- Relationship Map was moved to a dedicated lower contextual zone.
- Completion and audit widgets now share the lower zone through `companyQualityStack`, visually tying relationship coverage to account readiness.
- At 1024px the lower zone stacks while its two quality cards share available width.

## Widget-system decisions

- Added the shared `DecisionWidget` primitive for P3, Lead InoFit, reused Company B3, Company B3, and Company InoFit.
- Added the shared `DecisionCopy` renderer for decision boards, entry briefs, account readiness, company context, and outreach previews.
- Removed duplicated Lead/Company/P3 copy-rendering implementations.
- The shared widget contract contains:
  - clear title,
  - optional icon,
  - one concise summary or complete bullet group,
  - explicit review status,
  - optional board-level Review/View full actions.
- Existing handlers are reused. No fake or non-functional CTA was introduced.

## Text-rendering decisions

- Primary widgets remain summary-first and deterministic.
- Usable cached intelligence renders as one complete short sentence or complete bullet groups.
- Missing, legacy, mixed-language, or non-decision-ready content renders as `Needs review` with a reason.
- Primary widgets do not rely on line clipping or ellipsis.
- Full cached reports remain available through explicit View full / Review actions.
- No AI request runs on render, page load, or keystroke.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS — structure lint passed |
| `npm run typecheck` | PASS — backend TypeScript check and frontend production build passed |
| `npm run check` | PASS — backend check and frontend production build passed |
| `npm run build` | PASS — backend and frontend production builds passed |

The frontend production build transformed 1,695 modules successfully.

No Git command was run and no commit was created.

## Manual verification

Verified in the local InoLead browser with:

- Lead: Mohammed Jaber Al Lawati
- Company: National Bank of Oman

### Lead Profile desktop layout

- 1440px: main decision cockpit and support rail remain balanced; lower timeline/B3 zone uses two columns.
- 1280px: main and lower two-column systems remain readable without collision.
- 1024px: main cockpit remains compact and the lower contextual zone stacks to one column.
- No horizontal page scrolling was detected at any tested width.
- Maximum measured gap between top-level profile sections was 10px.

### Company Profile desktop layout

- 1440px: Entry Brief leads into B3/InoFit, while discovery and timeline remain secondary.
- 1280px: main cockpit and lower relationship/quality zone preserve two-column balance.
- 1024px: lower relationship/quality zone stacks and quality cards use two compact columns.
- No horizontal page scrolling was detected at any tested width.
- Maximum measured gap between top-level profile sections was 10px.

### Widget readability

- Lead rendered 20 shared decision widgets: 8 P3, 6 Lead InoFit, and 6 reused Company B3 widgets.
- Company rendered 12 shared decision widgets across B3 and Company InoFit.
- No ellipsis, three-dot clipping, raw JSON, or `[object Object]` appeared in the inspected primary decision regions.
- Review states remained clear and visually distinct.

### Empty-space reduction

- Timeline and reused Company B3 no longer interrupt the main Lead decision sequence.
- Company relationship coverage no longer pushes B3/InoFit away from the decision-first flow.
- Dedicated lower grids keep contextual content visually connected and remove the previous irregular center/lower composition.
- Top-level vertical rhythm remained a compact 10px in the tested profiles.

### Information hierarchy

- The first scan now follows identity → next decision → intelligence boards → support rail → contextual history/relationships → quality completion.
- Main intelligence boards have priority over supporting relationship and timeline content.
- Review and View full actions remain at board level, avoiding button clutter inside every card.

### Closeness to approved direction

- Both pages use the same decision-cockpit composition and shared widget implementation.
- Light glass surfaces, layered panels, restrained gradients, subtle hover/focus polish, and compact spacing remain consistent.
- The pages behave as operational decision surfaces rather than static report layouts.

### Existing-action verification

- Company B3 `View full` opened the existing full-detail modal.
- The modal displayed cached structured content and closed normally.
- No AI generation or external mutation occurred during verification.

## Screenshots

- `docs/quality/screenshots/40b-lead-rebuild-1440.png`
- `docs/quality/screenshots/40b-lead-lower-context.png`
- `docs/quality/screenshots/40b-company-rebuild-1440.png`
- `docs/quality/screenshots/40b-company-lower-context.png`

## Known risks

- Existing legacy and mixed-language stored intelligence can produce several `Needs review` widgets until a user explicitly reviews or refreshes it.
- Lower-zone height depends on available cached timeline and intelligence content; the grid prevents gaps between top-level zones but does not force unrelated panels to equal heights.
- Very long unbroken source strings wrap and may increase a card's height, but do not create horizontal page overflow.

## Deferred items

- No stored intelligence was rewritten or regenerated.
- No backend summary schema or migration was added.
- No new inline editor was introduced; existing review and full-detail workflows are preserved.
- Mobile beyond the existing responsive stacking system was not redesigned in this desktop-first phase.
- Dashboard, All Leads, Settings, Conversations, Meetings, and Proposals were deliberately left outside this phase.

## Safety confirmation

- `WebAdress` was not renamed.
- SQLite data was not reset, deleted, or migrated.
- `.env.local` was not inspected, printed, copied, summarized, or exposed.
- No secret or token was exposed to frontend code.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No AI-on-load, AI-on-keystroke, auto-send, or external mutation behavior was added.
- LinkedIn and WhatsApp remain copy-first/manual-send.
- No Gmail or Google Calendar/Meet/Drive/Docs/Slides mutation was performed.
