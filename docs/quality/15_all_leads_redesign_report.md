# Phase 12 - All Leads Redesign Report

## Outcome

All Leads is now a dedicated operational workspace instead of a legacy CRM list. It loads existing lead, company, outreach, audit, and intelligence truth without generating P3, B3, InoFit, or messages on page load.

## Files Changed

- `backend/src/routes/leads.routes.ts`
- `frontend/src/api/leads.api.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/types/lead.ts`
- `frontend/src/components/leads/index.ts`
- `frontend/src/styles/index.css`

## Files Created

- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/components/leads/lead-operations.ts`
- `frontend/src/components/leads/LeadWorkQueue.tsx`
- `frontend/src/components/leads/LeadOperationalCard.tsx`
- `frontend/src/components/leads/LeadViews.tsx`
- `frontend/src/components/leads/LeadFilters.tsx`
- `frontend/src/components/leads/LeadQuickActions.tsx`
- `frontend/src/components/leads/LeadIntelligenceChips.tsx`
- `frontend/src/components/leads/LeadBulkActions.tsx`
- `frontend/src/styles/all-leads.css`

## Views Implemented

- **Work Queue** is the default and groups leads by the most important current action.
- **Deck** provides richer cards with an operational decision summary.
- **List** provides compact, scannable rows.
- **Table** provides a secondary dense view inside its own horizontal scroll container.

The previous All Leads implementation remains available only for the archived view. New All Leads behavior is not implemented in `legacy-pages.tsx`.

## Work Queue Logic

Each lead is assigned to one primary queue using this deterministic order:

1. Replied / Meeting Potential
2. Follow-up Due
3. Needs Company Match
4. Needs Message
5. Needs Improvement
6. Ready to Send
7. Awaiting Reply
8. Needs Intelligence
9. Archive / Nurture

The current 59-lead dataset produced:

| Primary queue | Count |
|---|---:|
| Replied / Meeting Potential | 2 |
| Follow-up Due | 23 |
| Needs Company Match | 33 |
| Needs Message | 1 |
| Needs Improvement | 0 |
| Ready to Send | 0 |
| Awaiting Reply | 0 |
| Needs Intelligence | 0 |
| Archive / Nurture | 0 |

There are 18 leads with no message in the dataset. Seventeen also qualify for a higher-priority queue and are therefore placed under Follow-up Due or Needs Company Match. The `Message: Missing` filter exposes all 18. This preserves the explicitly required single-placement priority order while keeping the complete missing-message population accessible.

Message quality checks are deterministic: generic opening, missing company context, missing role relevance, weak CTA, excessive length, and open audit findings. Missing and weak messages are separate states.

## Filters

Compact filters cover:

- P0-P4 priority
- contact category
- missing, ready, weak, sent, and replied message states
- due, overdue, upcoming, and absent follow-up
- company present, missing, or pending match
- missing P3, Lead InoFit, company B3, or audit issue
- LinkedIn, email, and WhatsApp availability
- active, archived, and nurture lifecycle state

`Active` means any lead that is not archived, nurture, or inactive. This correctly includes operational states such as `waiting_response`.

## Search

Search is null-safe and covers lead name, company/account, role, location, category, message type, platform, priority action, and outreach note. Browser verification confirmed that searching `AlWaleed AlSaifi` returned the target lead and excluded unrelated leads.

## Lead Surfaces

Cards and rows show identity, role, company, location, priority, score, queue action, message state, follow-up state, sync state, compact intelligence truth, and available channel links. The table adds category, audit, and intelligence columns without becoming the default surface.

No full P3, B3, InoFit, source report, or raw JSON is rendered on All Leads.

## Quick Actions

The visible primary action follows the queue. Secondary actions are in a compact More menu:

- Full Lead Profile
- Open Company when a company exists
- Create or improve message
- Mark sent
- Mark replied
- Schedule follow-up
- Archive / nurture or restore

Mark sent, mark replied, archive, restore, and bulk archive are explicit and confirmed. Create/Improve opens a review drawer and routes to the existing automation workflow. It never sends or generates AI content automatically. Missing context is disclosed before routing.

## Bulk Actions

Selected leads can be audited, exported to CSV, or archived after confirmation. Bulk AI generation and automatic reprocessing were deliberately not introduced.

## Intelligence And Audit Truth

The additive read-only endpoint `GET /api/leads-operational-context` returns evidence count, company B3 availability, company InoFit availability, and lead decision-brief readiness.

Chips distinguish:

- P3 ready/missing
- Lead InoFit ready/missing
- company ready/incomplete/missing
- message ready/missing/weak/sent/replied
- Audit clear / Audit not available / Needs completion

`Audit clear` appears only when an audit run exists and the lead has neither open mapped audit issues nor deterministic completion gaps. With no audit run, the UI says `Audit not available`.

## Mobile Behavior

- Work Queue remains the default.
- Search stays in the top toolbar.
- Filters become an off-canvas drawer below 1100 px.
- Cards collapse to one content column below 700 px.
- Actions and bulk controls scroll horizontally inside their own containers.
- The dense table scrolls inside its wrapper, not at page level.
- Bottom safe-area padding prevents navigation overlap.

The temporary viewport override used during verification was reset. A full mobile browser measurement timed out while the dense table was active; responsive behavior was therefore also verified through the compiled CSS breakpoint rules.

## Manual Verification

- PASS: 59 leads loaded in the in-app browser.
- PASS: all nine queue summaries and counts rendered.
- PASS: Work Queue is the default.
- PASS: Deck, List, and Table controls rendered; Deck opened successfully.
- PASS: search isolated the requested lead.
- PASS: 18 missing-message records confirmed from SQLite/data logic.
- PASS: missing and weak are separate message states and filter options.
- PASS: due follow-up records are visible and actionable.
- PASS: missing/pending company truth does not crash the page.
- PASS: Lead Profile and Company actions reuse existing navigation callbacks.
- PASS: channel links render only when data exists.
- PASS: no raw JSON is rendered.
- PASS: no AI generation or send action occurs on load.
- PASS: Dashboard, Lead Profile, and Company Profile code paths were not redesigned.

## Commands Run

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

Production build transformed 1,630 frontend modules successfully. Backend TypeScript build also passed.

## Compatibility Decisions

- No SQLite schema or existing data was deleted or reset.
- No Google integration code was changed.
- Google Sheets compatibility and `WebAdress` naming were untouched.
- Existing lead/profile/company APIs remain compatible.
- The only backend addition is a read-only operational context endpoint.

## Known Risks

- Most legacy company links have `company_match_status = unknown`; deterministic priority correctly sends many of them to Needs Company Match until confirmation data improves.
- Deterministic message quality is intentionally conservative and is not a replacement for a reviewed audit.
- Bulk audit depends on the existing audit route and its guardrails.
- Table view is intentionally dense and may be slower than Work Queue on lower-powered mobile devices.

## Deliberately Deferred

- Lead Automation redesign
- Dashboard changes
- Lead and Company Profile redesign
- Google integration changes
- automatic AI generation, bulk message generation, or auto-send
- a new reprocessing-job UI
- an Add to Nurture bulk mutation distinct from the existing archive/nurture action
