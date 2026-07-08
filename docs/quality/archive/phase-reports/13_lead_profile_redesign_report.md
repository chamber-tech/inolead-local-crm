# Phase 10: Lead Profile Redesign

Date: 2026-06-28

## Outcome

The legacy inline Lead Profile was replaced in application routing by a dedicated Lead Intelligence Cockpit. The new page is decision-first, uses cached intelligence only, and keeps long evidence/report content behind drawers and modals.

## Files and Components

- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/components/leads/LeadProfileHeader.tsx`
- `frontend/src/components/leads/LeadDecisionBrief.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/leads/P3Carousel.tsx`
- `frontend/src/components/leads/lead-display.ts`
- `frontend/src/components/leads/index.ts`
- `frontend/src/styles/lead-profile.css`
- `frontend/src/api/leads.api.ts`
- `frontend/src/types/lead.ts`
- additive `GET /api/leads/:id/source-evidence`

## Data Sources

The page uses lead details, deterministic lead decision brief, related company leads, cached lead briefs, Phase 9 audit items, source evidence, and cached company data. It does not invoke AI on load.

## Behavior

- The Lead Decision Brief is the first decision module after identity and actions.
- Why, angle, suggested language, avoid guidance, next action, asset, confidence, and freshness are concise fields.
- P3 appears as a carousel; full content opens in a modal and markdown syntax is removed.
- B3 is labeled `Company B3 Snapshot / Reused from Company Profile`; unmatched legacy data is labeled `Legacy B3 / Needs company-level review`.
- Lead Entry InoFit and company context have distinct ownership labels.
- Related account contacts show role, priority, status, and open-lead behavior.
- Outreach is review-oriented and never auto-sends. Mark Sent/Replied remain explicit actions.
- Audit status is compact and opens a drawer for full issues.
- Source evidence is collapsed by default and opens in a drawer.
- Missing optional data uses safe empty states.

## Validation

- Backend typecheck: PASS
- Frontend TypeScript and production build: PASS
- `npm run lint:structure`: PASS
- `npm run typecheck`: PASS
- `npm run check`: PASS
- `npm run build`: PASS
- Missing-data branches are guarded in component rendering.
- The in-app browser control connection timed out during tab selection, so visual automation could not be completed in this run. Application compilation, routing contracts, and live-database read paths were verified without claiming screenshot coverage.

## Risks and Deferred Work

- Existing message generation remains in Lead Automation; this page intentionally provides review and navigation rather than background generation.
- Scheduling routes to the existing Meetings workflow.
- Company Profile redesign, All Leads, and Automation are not implemented by this report.
- Google integrations, SQLite intelligence, Sheets compatibility, and `WebAdress` were not changed.
