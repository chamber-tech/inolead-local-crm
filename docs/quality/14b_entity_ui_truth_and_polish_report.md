# Phase 11B: Entity UI Truth and Polish

Date: 2026-06-29

## Audit Mapping Corrections

- Lead and company pages now distinguish `Audit not available`, unresolved audit findings, visible local intelligence gaps, and a genuinely clear state.
- Audit items are read only from the latest audit run.
- Visible gaps are merged with Phase 9 findings and deduplicated.
- `Audit clear` is rendered only when an audit exists, has no unresolved matching items, and the page detects no required intelligence gap.
- Audit widgets show the top three issues, recommended action, availability/freshness labels, and a full drawer action.

The live database currently has zero audit runs. The correct UI state is therefore `Audit not available`, accompanied by visible completion issues. It no longer claims that incomplete entities are clear.

## IntelligenceCompletionStack

Added `frontend/src/components/intelligence/IntelligenceCompletionStack.tsx`.

The compact stack consolidates missing P3, lead/company InoFit, message, company match, Decision Brief, evidence, and Company B3 into one structured surface. Each row explains why the item matters, the next action, whether AI is required, and an explicit CTA where supported. No CTA auto-runs on page load.

## Lead Profile Fixes

- Command bar context now says `Lead Profile` / `پروفایل لید`, not All Leads.
- Missing P3, Lead Entry InoFit, message, company, brief, evidence, Company B3, and Company InoFit feed the truth model.
- Repeated large empty P3/B3/InoFit cards are removed when data is absent.
- Existing intelligence remains compact and detailed content stays in drawers/modals.
- Freshness labels identify cached deterministic content, audit date, and not-generated state.
- Mobile decision fields become a single vertical column.
- The sticky action row scrolls horizontally on mobile and the page reserves safe bottom space.

## Company Profile Fixes

- Missing B3, Company InoFit, entry brief, evidence, and relationship coverage feed the company truth model.
- When B3 and InoFit are both missing, they appear in one completion workflow: generate B3 first, then InoFit.
- Relationship Map remains prominent for known contacts.
- Empty B3/InoFit panels no longer create a large blank column.
- Contact Discovery shows four roles initially and has a View all action.
- Company audit cannot show clear while required company intelligence is missing.

## Companies Page Fixes

- Repeated B3/InoFit missing chips are consolidated into one intelligence-gap chip.
- Cards show known-lead count, single/multi-contact coverage, best entry person when available, and truthful unmapped-opportunity fallback.
- Priority remains a compact chip.
- Filters and deck/list behavior are unchanged but visually calmer.
- The enriched companies API adds `bestEntryPerson` without changing existing fields.

## Dashboard Deck Micro-Fix

- Sparse Decision Brief cards receive a `sparseBrief` state and compact `More details` hint.
- Sparse cards no longer stretch a large white body merely to fill the deck height.
- Rich briefs retain their existing structured fields and deck behavior.
- Dashboard API was not changed.

## Live Data Verification

Observed without modifying SQLite:

- 59 leads total
- 50 leads missing P3
- 51 leads missing Lead Entry InoFit
- 18 leads missing outreach message
- 2 leads missing a primary company
- 59 leads without attached source evidence
- 57 linked leads with missing company B3 and/or Company InoFit
- 38 companies total
- 38 companies missing Company B3
- 37 companies missing Company InoFit
- 8 companies with multiple known contacts
- 0 audit runs in the live database

## Browser Verification

Verified in the in-app browser:

- Companies navigation and all 38 company cards load.
- Cards show compact priority, relationship coverage, best entry person, and grouped intelligence gaps.
- Company Profile opens with the correct page title.
- Company Entry Brief remains first.
- Missing B3/InoFit appear in the completion stack with the correct generation order.
- Company Audit shows `Audit not available`, never `Audit clear`.
- Relationship Map opens the related Lead Profile.
- Lead Profile command context says `Lead Profile`.
- Lead completion stack reflects missing P3, Lead Entry InoFit, evidence, Company B3, and Company InoFit.
- Lead Audit shows `Audit not available` with the top three visible issues.
- Dashboard sparse brief exposes `More details` and no longer relies on an empty filled card body.

The browser viewport tool timed out during automated mobile-bound measurement and was reset successfully. Mobile behavior was additionally validated through responsive CSS/build inspection; no screenshot-based mobile pass is claimed.

## Commands

- `npm run lint:structure`: PASS
- `npm run typecheck`: PASS
- `npm run check`: PASS
- `npm run build`: PASS

## Known Risks

- Local gap detection intentionally errs toward showing incomplete intelligence rather than a false clear state.
- Evidence expectations are currently entity-level; future audit configuration may distinguish records that intentionally require no evidence.
- The live dataset has no active Company B3, so populated Company B3 visual behavior remains covered by component/build logic rather than a live record.
- Legacy location data can contain extraction noise; Phase 11B displays stored values but does not rewrite them.

## Deliberately Deferred

- Phase 12 and All Leads redesign.
- Lead Automation redesign.
- Automatic intelligence generation or overwrite.
- Google integration, Sheets compatibility, `WebAdress`, or SQLite data changes.
- Dedicated company-only/contact-discovery persistence model.
