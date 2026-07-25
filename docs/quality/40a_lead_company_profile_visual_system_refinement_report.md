# Phase 40A — Lead/Company Profile Visual System Refinement

Date: 2026-07-13
Status: Complete

## Scope

This phase refines the Lead Profile and Company Profile as a shared, premium operational cockpit. It builds on the deterministic decision-widget information architecture completed in Phase 40C and adds a restrained visual polish pass plus explicit desktop verification at approximately 1440px, 1280px, and 1024px.

The phase is intentionally limited to profile presentation, widget readability, layout balance, and interaction polish. It does not change workflow logic, API behavior, data models, AI generation, or external mutations.

## Files changed

- `frontend/src/styles/lead-profile.css`
- `frontend/src/styles/company-intelligence.css`
- `docs/quality/40a_lead_company_profile_visual_system_refinement_report.md`
- `docs/quality/screenshots/40a-lead-1440.png`
- `docs/quality/screenshots/40a-lead-1280.png`
- `docs/quality/screenshots/40a-lead-1024.png`
- `docs/quality/screenshots/40a-company-1440.png`
- `docs/quality/screenshots/40a-company-1280.png`
- `docs/quality/screenshots/40a-company-1024.png`

The existing Phase 40C component and renderer changes remain the foundation for complete-sentence, bullet, and `Needs review` widget states.

## Behavior implemented

- Applied a consistent soft-glass treatment to the Lead and Company identity, decision, intelligence, offer, and relationship surfaces.
- Added subtle layered gradients, restrained depth shadows, backdrop blur, and inset highlights without reducing text contrast.
- Added a small hover lift and soft focus highlight to primary decision widgets.
- Added `prefers-reduced-motion` handling that disables transitions and lift effects.
- Kept existing decision hierarchy and actions unchanged.
- Preserved the deterministic rendering contract: complete short sentence, two to four complete bullets, or an explicit review state.
- Preserved all existing explicit review, refresh, view-full, copy, meeting, export, and navigation entry points.

## Information architecture retained and verified

### Lead Profile

- Compact identity hero, status chips, and primary action row.
- Decision Brief with next action first and five supporting decision cells.
- Eight-card P3 decision board.
- Six-card Lead InoFit / recommended offer-path board.
- Six-card reused Company B3 board.
- Secondary outreach, related-lead, evidence, timeline, completion, and quality widgets.

### Company Profile

- Compact company identity hero, account metrics, and action row.
- Company Entry Brief with next action first and five supporting cells.
- Six-card B3 decision board.
- Six-card Company InoFit / offer-path board.
- Secondary account-readiness, relationship, contact-discovery, timeline, evidence, completion, and quality widgets.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS — structure lint passed |
| `npm run typecheck` | PASS — backend TypeScript check and frontend production build passed |
| `npm run check` | PASS — backend check and frontend production build passed |
| `npm run build` | PASS — backend and frontend production builds passed |

The frontend production build transformed 1,694 modules successfully.

No Git command was run during this phase, as explicitly required.

## Manual verification

Browser verification used the local InoLead app with:

- Lead: Mohammed Jaber Al Lawati
- Company: National Bank of Oman

### Lead Profile desktop layout

| Approximate viewport | Horizontal overflow | Main cockpit behavior | Maximum measured gap between top-level sections |
| --- | --- | --- | --- |
| 1440px | None | Balanced main column and right rail | 10px |
| 1280px | None | Balanced main column and right rail | 10px |
| 1024px | None | Compact main column with two-column support rail | 10px |

At all widths, 8 P3 cards, 6 Lead InoFit cards, and 6 Company B3 cards remained present.

### Company Profile desktop layout

| Approximate viewport | Horizontal overflow | Main cockpit behavior | Maximum measured gap between top-level sections |
| --- | --- | --- | --- |
| 1440px | None | Balanced account main column and right rail | 12px |
| 1280px | None | Balanced account main column and right rail | 12px |
| 1024px | None | Compact main column with two-column support rail | 12px |

All 12 Company B3/InoFit decision widgets remained present at every verified width.

### Widget readability and text rendering

- No ellipsis character or three-dot clipping appeared in the inspected Lead or Company primary decision regions.
- No raw JSON or `[object Object]` appeared in the inspected primary widget regions.
- Stored usable intelligence rendered as complete short sentences or complete bullet groups.
- Missing, mixed-language, or non-decision-ready intelligence rendered as a clear `Needs review` state with a reason and existing review/refresh path.
- Full-detail views remain available for content that should not be compressed into a decision card.

### Space utilization

- No giant empty center region was observed.
- Top-level sections maintained tight 10–12px vertical rhythm.
- Main intelligence boards and right-rail support widgets remain visually connected rather than appearing as isolated slabs.
- At 1024px the layout stays dense without horizontal scrolling or content collision.

### Consistency with the approved visual direction

- Lead and Company pages use the same light premium surface language.
- Decision cards share consistent borders, highlights, spacing, hover lift, focus treatment, and reduced-motion behavior.
- Identity, next action, intelligence boards, supporting context, and activity/evidence retain a clear visual order.
- Motion remains restrained and functional rather than decorative.

## Screenshots

- `docs/quality/screenshots/40a-lead-1440.png`
- `docs/quality/screenshots/40a-lead-1280.png`
- `docs/quality/screenshots/40a-lead-1024.png`
- `docs/quality/screenshots/40a-company-1440.png`
- `docs/quality/screenshots/40a-company-1280.png`
- `docs/quality/screenshots/40a-company-1024.png`

## Known risks

- Some stored legacy or mixed-language intelligence intentionally appears as `Needs review`; this is preferable to presenting unreliable fragments as decision-ready content.
- Backdrop blur support varies slightly by browser. The opaque gradient fallback keeps the cards readable when blur is unavailable.
- Very long unbroken source strings can still increase card height, but they wrap rather than causing page overflow.

## Deferred items

- No stored intelligence was rewritten or regenerated.
- No new inline editor or new review workflow was introduced; only existing handlers and workflow entry points are used.
- Mobile-specific redesign beyond the existing stacking behavior was not part of this desktop-first phase.
- Unrelated CRM pages, workflow logic, provider routing, backend services, database schema, and migrations were deliberately left unchanged.

## Safety confirmation

- `WebAdress` was not renamed.
- SQLite data was not reset, deleted, or migrated.
- `.env.local` was not inspected, printed, copied, summarized, or exposed.
- No secret or token was exposed to frontend code.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No AI-on-load, AI-on-keystroke, auto-send, or external mutation behavior was added.
- LinkedIn and WhatsApp remain copy-first/manual-send.
- No Gmail or Google Calendar/Meet/Docs/Slides/Drive mutation was performed.
