# Phase 8 Dashboard Redesign Report

Date: 2026-06-28

## Scope

Phase 8 replaces the legacy KPI-first Dashboard with a Decision & Action Command Center. Only the Dashboard route and its dedicated frontend components were redesigned. Lead Profile, Company Profile, All Leads, Automation, Meetings, Emails, Settings, backend logic, Google integrations, Google Sheets compatibility, SQLite data, routes, and `WebAdress` compatibility were not changed.

## Files Added

- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/api/dashboard.api.ts`
- `frontend/src/types/dashboard.ts`
- `frontend/src/components/dashboard/DashboardHero.tsx`
- `frontend/src/components/dashboard/WatchRail.tsx`
- `frontend/src/components/dashboard/UrgentQueue.tsx`
- `frontend/src/components/dashboard/BriefDetailModal.tsx`
- `frontend/src/components/dashboard/index.ts`
- `frontend/src/styles/dashboard-command-center.css`

## Files Updated

- `frontend/src/app/App.tsx`: routes Dashboard rendering to the dedicated `DashboardPage`.
- `frontend/src/components/intelligence/types.ts`: adds compact Say/Avoid fields to the brief view model.
- `frontend/src/components/intelligence/DecisionBrief.tsx`: displays bounded Say/Avoid guidance in deck cards.
- `frontend/src/styles/index.css`: imports the isolated Dashboard stylesheet.
- `scripts/lint-structure.mjs`: protects the Phase 8 architecture files.

The old Dashboard export in `legacy-pages.tsx` is no longer routed or bundled as the active Dashboard. No new Dashboard logic was added to the legacy module.

## Components Used

- `HeroActionCard`
- `NextActionButton`
- `DecisionBriefDeck`
- `FloatingWidget`
- `GlassPanel`
- `GlassModal`
- `EmptyState`
- `PriorityChip`
- `StatusChip`
- `RiskChip`

The redesign composes Phase 7 primitives rather than introducing a second visual system.

## Command-Center Data Mapping

Dashboard loads only:

```http
GET /api/dashboard/command-center
```

Mapping:

| API group | Dashboard surface |
|---|---|
| `critical_actions[0]` | dominant hero action |
| `decision_briefs` | Decision Brief Deck |
| `relationship_risks` | first risk in Watch Rail and active brief deck |
| `daily_brief.payload.followups_due` | follow-up signal in Watch Rail |
| `upcoming_important_events` | meeting signal in Watch Rail |
| `strategic_company_watch` | company signal fallback in Watch Rail |
| `message_improvement_queue` | Watch Rail and urgent queue when high/critical |
| `meeting_prep_queue` | urgent queue when high/critical |
| `quiet_state` | quiet hero and compact next focus |
| `generation_mode` | deterministic/cached readiness indicator |

The frontend adapter supplies safe empty arrays and a quiet-state fallback for partial responses. Dashboard does not call an AI endpoint and does not trigger report generation.

## Visual Hierarchy

1. **Critical:** exactly one dark Hero Action Card answers what to do now.
2. **High:** a narrow right rail shows at most three varied signals, not a stack of repeated risks.
3. **Medium:** active briefs are horizontally browsable in a single-active-card deck.
4. **Low:** readiness, priority, type, and risk are compact chips.
5. **Hidden:** full brief detail, Say/Avoid guidance, assets, confidence, and next steps live inside a modal.

The previous pipeline KPI strip, large totals, response-rate cards, priority chart, hot-lead grid, and equal card layout are not rendered by the new Dashboard.

## Hero Behavior

- Uses the highest critical action when available.
- Shows entity/lead context when supplied by the API.
- Combines a short reason with one recommended action.
- Primary CTA opens the existing lead profile when a lead ID is available.
- Secondary CTA opens the existing Meetings page.
- If no critical action exists, the same dominant surface becomes a calm quiet-state hero rather than being replaced with statistics.

## Watch Rail

The rail is deliberately limited to three items and prioritizes variety:

1. relationship risk
2. overdue follow-up
3. upcoming meeting
4. high message-improvement issue as fallback
5. strategic company watch as fallback

Every item contains a short reason, recommended action, compact status, and detail interaction. No generic counts appear.

## Decision Brief Deck

- Combines active lead/company/next-action briefs with active risk, message, and meeting briefs.
- Deduplicates by brief ID.
- Limits the loaded visual deck to 12 active briefs.
- Shows one active card; side cards are faded and offset.
- Shows compact why/best-angle/Say/Avoid/next-action fields where available.
- Opens full operational detail in `GlassModal`.
- Does not display raw payload JSON or long P3/B3/InoFit reports.

## Urgent Queue

The optional queue renders only high or critical message-improvement and meeting-prep briefs. It is capped at three compact items and never displays full message text.

## Loading, Error, Partial, And Quiet States

- Loading uses calm monochrome skeletons matching the final asymmetric layout.
- Error uses a non-alarming glass Empty State with Retry.
- Partial endpoint responses render only populated sections.
- Empty blocks are omitted.
- Quiet state keeps one meaningful hero and a compact next focus.

## Interaction Behavior

- Hero lead action opens the existing Full Lead Profile path.
- Meeting actions use the existing Meetings navigation.
- Brief, risk, message, and meeting items open an accessible modal.
- Modal closes with Escape and restores focus through the Phase 7 overlay primitive.
- Detail rows render selected human-readable fields only.
- No raw JSON fallback is used.

## Manual Verification

Verified in the running local application at `http://127.0.0.1:5173/`.

### Desktop, 1440 x 900

- exactly one hero action
- exactly one compact Watch Rail
- exactly one Decision Brief Deck
- optional urgent queue only when populated
- three watch items maximum
- no KPI strip, pipeline mini-grid, or equal dashboard grid
- document width equals viewport width
- page height approximately 925px, requiring only negligible vertical movement
- modal opens from the active brief and closes with Escape
- no `[object Object]` or raw JSON

### Mobile, 390 x 844

- one-column hero, rail, and deck flow
- document and body width equal viewport width
- no horizontal page overflow
- three watch items remain scannable
- deck retains horizontal card browsing
- bottom navigation remains available

### Compatibility

- All Leads loaded after Dashboard navigation.
- Dashboard reopened successfully.
- all eight existing navigation destinations remained present.
- browser console contained no warnings or errors.

## Command Results

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

## Known Risks

- The command-center endpoint performs deterministic cache backfill on load; large future datasets may benefit from background refresh even though no heavy AI is called.
- The Dashboard can open existing lead and meeting flows. A dedicated Company Profile route is not available yet, so company details remain in the safe brief modal.
- Source content can mix Persian and English because existing briefs preserve their generated language.
- The old Dashboard implementation remains as inactive legacy code until the broader legacy-page decomposition phase; `App.tsx` no longer routes to it.

## Deliberately Deferred

- Lead Profile redesign
- Company Profile and company route
- All Leads redesign
- background command-center refresh jobs
- direct message editing inside Dashboard
- direct meeting creation modal inside Dashboard
- notification center behavior
- global Ask InoLead wiring
- legacy page module decomposition outside Dashboard routing

## Phase 8B: Visual Hierarchy And One-Page Correction

Phase 8B corrects the vertical density and visual hierarchy observed after the first Dashboard redesign. The API contract, backend behavior, Google integrations, Google Sheets compatibility, and stored data were not changed.

### Problems Corrected

- The 1440 x 900 layout previously reached approximately 925px and required vertical movement.
- The brief deck exposed too many visually equal cards and allowed the section to stretch vertically.
- Watch items repeated the same visual weight instead of supporting one dominant action.
- The urgent queue occupied a full widget-sized region even when only one compact alert was useful.
- Decorative hero content competed with the primary decision and action.

### Hierarchy Changes

1. **Critical:** the Hero remains the only dominant surface and contains one primary action.
2. **High:** Watch is capped at three compact, varied items.
3. **Medium:** the brief deck renders a true three-card window: one active card and two subdued side cards.
4. **Low:** the urgent queue is a single compact strip, capped at 74px on standard laptop heights and 66px on shorter screens.
5. **Hidden:** full brief detail remains in the accessible modal.

The desktop Dashboard now uses explicit viewport-bound rows. The command bar, page introduction, Hero/Watch row, and Deck/Urgent row fit inside the available workspace without page scrolling. The brief deck has a bounded height instead of stretching into unused viewport space.

### Responsive Verification

| Viewport | Document | Hero / Watch | Deck | Urgent | Visible deck cards | Command overlap | Page scroll |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1440 x 900 | 1440 x 900 | 288px | 278px | 74px | 3 | 0px | None |
| 1366 x 768 | 1366 x 768 | 238px | 238px | 66px | 3 | 0px | None |
| 1280 x 800 | 1280 x 800 | 248px | 248px | 66px | 3 | 0px | None |

Additional browser verification:

- the active brief opened its detail modal successfully
- the modal closed successfully and left no dialog mounted
- the Deck advanced from `1 / 12` to `2 / 12`
- no raw JSON appeared
- no browser console warnings or errors were reported
- the temporary viewport override was reset after verification

### Phase 8B Files Changed

- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/components/dashboard/DashboardHero.tsx`
- `frontend/src/components/dashboard/UrgentQueue.tsx`
- `frontend/src/components/intelligence/Deck.tsx`
- `frontend/src/types/dashboard.ts`
- `frontend/src/styles/dashboard-command-center.css`
- `frontend/src/styles/premium-intelligence.css`

### Phase 8B Scope Guardrails

- no Dashboard API changes
- no backend changes
- no database or migration changes
- no Google OAuth, Calendar, Gmail, or Sheets changes
- no redesign of Lead Profile, All Leads, or Lead Automation

### Phase 8B Command Results

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

## Phase 8C: Visual Quality Correction

Phase 8C is a Dashboard-only visual and interaction correction. It does not change the Dashboard API, backend behavior, database, Google integrations, Google Sheets compatibility, or any non-Dashboard page.

### Visual Problems Fixed

- Replaced the compressed top-heavy layout with a viewport-filling two-row cockpit.
- Removed the large unused lower area while retaining a no-scroll laptop layout.
- Turned the plain dark Hero into a two-part command surface with a visual intelligence object.
- Replaced loud critical badges with restrained monochrome treatment.
- Made cyan/electric blue the sparse intelligence accent for active decisions, the Hero target, Watch actions, and the active Deck edge.
- Increased the decision value and visual weight of the Watch Rail.
- Rebuilt the lower-right area as a persistent decision stack instead of a short urgent strip.
- Strengthened the active Decision Brief and reduced side-card dominance.

### Viewport Strategy

The desktop Dashboard uses an asymmetric 8/4 column layout and three viewport-aware rows:

1. compact page context
2. Hero Action plus Watch Rail
3. Decision Brief Deck plus Next Decision Stack

The main row consumes approximately 42–43% of the available workspace. The bottom row expands into the remaining height. This preserves one-page behavior without compressing all content into the upper half.

### Hero Graphic Changes

- Added a concentric target/bullseye built from CSS rings and the existing Lucide crosshair icon.
- Added two cyan signal nodes, crosshair guides, an intelligence label, impact state, and next-move indicator.
- Kept coral reserved for the primary CTA.
- Kept the secondary meeting action monochrome.
- Added only a subtle cyan inset spotlight; no decorative gradient was introduced.

### Color And Badge Changes

- Dashboard critical and priority chips now use charcoal/gray styling.
- Relationship risk uses a neutral dark indicator instead of a danger color.
- Cyan marks intelligence, active Deck state, meeting/opportunity watch types, and next-decision state.
- Coral remains limited to the primary Hero action.
- Red remains reserved for actual errors or danger states.

### Watch Rail Changes

- The rail renders three intelligence alerts with a larger first item.
- Each alert contains type, icon, title/entity, reason, recommendation, state, and compact Open affordance.
- Selection order prioritizes Relationship Risk, Upcoming Meeting or Meeting Prep, then New Opportunity or Follow-up.
- Message Quality remains a fallback when richer signals are unavailable.
- The current command-center response has no upcoming meeting or strategic company opportunity, so the verified rail correctly shows Relationship Risk, Follow-up, and Message Quality without inventing data.

### Decision Brief Deck Changes

- Exactly three cards remain visible: one 62% active card and two subdued side cards.
- The active card has a thin cyan edge and cyan intelligence styling.
- Brief content is structured into Why This Matters, Best Angle, Say This, Avoid This, and Next Action when those values exist.
- Missing fields are omitted rather than rendered as empty boxes.
- Side cards hide secondary fields and remain partially visible.
- Full detail still opens in the accessible modal; no raw JSON is rendered.

### Bottom Decision Stack

The lower-right panel now remains present and contains three compact, actionable modules:

- Next Move
- Follow-ups Due
- Message Improvement Queue

Each row exposes the current count or recommended action and an Open, Improve, or status affordance. The stack fills the bottom-right row without becoming an equal-card grid.

### Manual Verification

| Viewport | Document | Dashboard bounds | Hero | Bottom row | Watch items | Deck cards | Page scroll |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1440 x 900 | 1440 x 900 | 78–888px | 348px | 404px | 3 | 3 | None |
| 1366 x 768 | 1366 x 768 | 78–756px | 285px | 341px | 3 | 3 | None |
| 1280 x 800 | 1280 x 800 | 78–788px | 298px | 360px | 3 | 3 | None |

Additional checks:

- target graphic visible at every required viewport
- body and document dimensions equal the viewport at every required size
- no large empty lower area
- Watch Rail and decision stack remain inside their allocated rows
- active brief modal opens and closes correctly
- Deck navigation advances from `1 / 12` to `2 / 12`
- no raw JSON
- no browser console warnings or errors

### Phase 8C Files Changed

- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/components/dashboard/DashboardHero.tsx`
- `frontend/src/components/dashboard/WatchRail.tsx`
- `frontend/src/components/dashboard/UrgentQueue.tsx`
- `frontend/src/components/intelligence/DecisionBrief.tsx`
- `frontend/src/styles/dashboard-command-center.css`
- `frontend/src/styles/premium-intelligence.css`

### Phase 8C Command Results

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

### Remaining Risks

- The visible Watch categories depend on the current command-center response. Missing meeting or opportunity data is handled by meaningful fallbacks, not fabricated placeholders.
- Some briefs contain only a reason and next action; the active card intentionally keeps breathing room instead of displaying empty decision fields.
- Dashboard source content can still mix languages because existing deterministic briefs preserve their generated text.

## Phase 8 Final: Dashboard Explainability And Drill-down QA

This phase makes Dashboard summaries explainable and actionable without redesigning the Dashboard surface. It uses cached deterministic command-center arrays and existing Phase 7 overlay primitives. No heavy AI runs on Dashboard load.

### What Is Now Explainable

- active Decision Brief count
- Messages to Improve count
- Follow-ups Due count
- Recommended Next Move
- Relationship Risk
- Watch Rail items
- Decision Brief details
- Meeting Prep or missing-prep state
- Company Opportunity / strategic company watch
- generated time, source status, model, and brief lifecycle status

### Drill-down Coverage

| Dashboard item | Detail behavior |
|---|---|
| Messages to Improve | Opens a Side Drawer with meaning, issue categories, affected leads, company, priority, flag reason, recommended angle, and actions. |
| Follow-ups Due | Opens a Side Drawer grouped into Overdue, Due Today, and Upcoming with lead, company, priority, due date, days overdue, last sent date, last reply, recommendation, and actions. |
| Active Brief count | Opens a Side Drawer listing the exact cached active briefs represented by the count. |
| Relationship Risk | Opens an account-level modal with known, contacted, replied, and pending-message counts, related leads, recommendation, do-not-do guidance, and source state. |
| Recommended Next Move | Opens structured brief/action detail with entity context, why-now summary, next action, deadline when available, and CTA. |
| Decision Brief card | Opens structured detail containing only available decision fields and freshness metadata. |
| Upcoming Meeting | Opens the linked prep brief when available; otherwise explains that prep is missing and shows a disabled Generate Prep control because no generation interaction was added in this phase. |
| Company Opportunity | Opens a safe modal with company, opportunity, known leads, best entry person, offer direction, and next action. No incomplete Company route is used. |

### Message Improvement Count

The count comes directly from active `message_improvement_queue` items returned by `GET /api/dashboard/command-center`. These are existing/generated messages flagged by deterministic checks; they are not leads with missing messages.

The Drawer classifies real issue occurrences into:

- generic opening
- missing company context
- missing role relevance
- weak CTA
- too long

One message can trigger multiple categories, so the UI explicitly notes that category totals are issue occurrences rather than mutually exclusive lead counts.

### Follow-up Count

The count comes from `daily_brief.payload.followups_due`. The deterministic query includes active non-archived leads whose follow-up status is `due` and due date is today or earlier.

A small additive query enhancement now includes existing company, last-message-sent, and last-answer fields in the cached action payload. No table or sync contract changed.

### Relationship Risk Explanation

Relationship Risk remains company-scoped. Its detail view uses the existing account brief payload and displays:

- company name
- known leads
- contacted leads
- replied leads
- pending message paths
- risk type
- recommended action
- do-not-do guidance
- source freshness and deterministic model

The risk generator now includes a non-destructive `pending_messages` summary derived from existing lead status.

### Recommended Next Move

Next Move no longer ends at a vague action sentence. Opening it shows the associated lead/company entity, why-now summary, next action, available deadline, and direct lead or meeting CTA. When payload names are missing, the UI derives a safe entity label from the brief title or ID and explicitly identifies incomplete entity context.

### Freshness And Source Status

The Dashboard header shows:

- deterministic cached brief mode
- latest generated timestamp from the current command-center data
- Ready or Partial status

Each brief detail shows generated time, model, active/snoozed/dismissed/expired status, and whether a source hash exists. These details remain visually muted.

### Manual Verification

Verified in the local Dashboard:

- Messages to Improve opened with 20 real items, five issue categories, meaning text, affected leads, flag reasons, recommendations, CTAs, and no raw JSON.
- Follow-ups Due opened with 16 real items, Overdue and Due Today groups, due/last-sent/last-reply fields, Send Follow-up CTA, and no raw JSON.
- Relationship Risk opened for Bank Nizwa with company entity context, two known leads, two contacted leads, reply count, account path, do-not-do guidance, and freshness.
- Recommended Next Move opened with lead context, next action, Open Lead CTA, and freshness.
- Active Brief count opened a list of exactly 12 cached active briefs.
- Selecting a brief from that Drawer transitioned to the structured brief modal.
- Decision Brief detail retained the compact Risk Noted summary treatment; no large yellow warning block returned.
- no `[object Object]` and no raw payload JSON appeared.

No upcoming meeting or strategic company opportunity was present in the current command-center response during QA. Their code paths use existing prep/company briefs when data becomes available and safe empty/missing-prep behavior otherwise.

### Phase 8 Final Files Changed

- `backend/src/services/briefs/dailyActionBrief.service.ts`
- `backend/src/services/briefs/relationshipRiskBrief.service.ts`
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/components/dashboard/DashboardDrilldownModal.tsx`
- `frontend/src/components/dashboard/BriefDetailModal.tsx`
- `frontend/src/components/dashboard/UrgentQueue.tsx`
- `frontend/src/components/dashboard/WatchRail.tsx`
- `frontend/src/components/dashboard/index.ts`
- `frontend/src/types/dashboard.ts`
- `frontend/src/styles/dashboard-command-center.css`

### Command Results

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

### Known Risks

- Message category totals can exceed the message count because one message can fail multiple deterministic rules; this is disclosed in the Drawer.
- Historical cached daily briefs created before this phase may lack company/last-message fields until the deterministic refresh updates them.
- Meeting Prep generation remains unavailable as a direct Dashboard action; the disabled state prevents a misleading control.
- Company detail remains modal-based until the Company Profile route is completed.

### Deliberately Deferred

- Lead Profile redesign
- Company Profile redesign and route
- All Leads redesign
- direct inline message editing
- direct follow-up sending from Dashboard
- direct meeting-prep generation action
- Google integration or Sheets changes
- any AI generation during Dashboard load
