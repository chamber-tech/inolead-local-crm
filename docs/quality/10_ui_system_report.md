# Phase 7 Global Premium UI System Report

Date: 2026-06-27

## Scope

Phase 7 establishes the reusable Premium Monochrome Glass Command UI foundation. It deliberately does not redesign Dashboard, Lead Profile, Company Profile, Automation, Meetings, Emails, Reports, or Settings. Existing page logic and API contracts remain in place behind the new global shell and primitives.

No backend workflow, Google integration, Google Sheets mapping, SQLite data, route, or `WebAdress` compatibility behavior was changed.

## Components Created

### UI primitives

- `GlassPanel`
- `FloatingWidget`
- `ActionBar`
- `HeroActionCard`
- `GlassModal`
- `SideDrawer`
- `StatusChip`
- `PriorityChip`
- `RiskChip`
- `AIChip`
- `CompanyMatchChip`
- `NextActionButton`
- `EmptyState`
- `CompactStatsRail`

### Layout

- `AppShell`
- `CommandBar`

### Intelligence

- `DecisionBriefCard`
- `DecisionBriefDeck`
- generic keyboard-aware `Deck`
- `LeadDeck`
- `LeadDeckCard`
- `CompanyDeck`
- `CompanyCard`
- `IntelligenceCarousel`
- `InsightCard`
- `SourceEvidenceDrawer`
- `MessagePreviewCard`
- `MeetingPrepCard`
- `RelationshipMapWidget`

The components use small view models and callbacks rather than page-specific API calls, so future phases can reuse them with lead, company, meeting, and brief APIs.

## Shell Changes

- Replaced the inline legacy shell in `App.tsx` with reusable `AppShell`.
- Added a floating glass navigation rail with a compact local-system state.
- Preserved every existing navigation destination.
- Added a shared command bar with workspace context, global-search placeholder, Ask InoLead placeholder, risk/notification indicator, language switcher, and user/settings placeholder.
- Kept primary automation access at the top of the navigation.
- Added responsive compact navigation at tablet width and horizontally scrollable bottom navigation on mobile.
- Existing page components remain unchanged except for the message quick-view modal integration.

## Token Changes

`tokens.css` now defines reusable categories for:

- monochrome backgrounds and strong/muted glass surfaces
- soft and strong borders
- sparse coral primary and cyan intelligence accents
- shadows and glass blur
- radii
- spacing scale
- compact typography scale
- z-index layers
- motion timing
- focus ring

New rules are split across:

- `premium-shell.css`
- `premium-primitives.css`
- `premium-intelligence.css`

This avoids reintroducing another monolithic stylesheet.

## Visual Hierarchy

Components support `critical`, `high`, `medium`, `low`, and `hidden` importance levels:

- critical: dominant hero treatment
- high: larger floating panel
- medium: standard compact intelligence card
- low: quiet panel/chip treatment
- hidden: omitted until exposed by a modal, drawer, or collapsed workflow

Coral is limited to primary/urgent action. Cyan is limited to AI and intelligence emphasis. General surfaces and most chips remain monochrome.

## Modal And Drawer Behavior

- Frosted backdrop and glass surface
- Large overlay-specific corners
- Top action bar and compact summary
- Safe close only when the backdrop itself is selected
- Dedicated accessible close button
- `role="dialog"` and `aria-modal="true"`
- Escape-key close
- Focus moves to close control on open and returns to the previous control on close
- Body scroll is locked while open
- Content scroll stays inside the overlay
- Mobile overlays use a bottom-sheet presentation

The existing lead message quick view now uses `GlassModal`, giving the system one production integration of the primitive without changing message behavior.

## Deck And Carousel Behavior

- One active card with smaller/faded side cards
- Horizontal scroll and snap
- Previous/next controls
- Left/right keyboard navigation
- Active-card click callback
- Compact single-card-focused mobile fallback
- Generic render callback for brief, lead, company, P3, B3, InoFit, and meeting content in later phases

## Accessibility Decisions

- Interactive cards are buttons.
- Modal and drawer controls have accessible labels.
- Focus-visible uses the shared cyan focus token.
- Escape closes overlays.
- Focus is restored after overlay close.
- Navigation has an explicit accessible label.
- Text remains dark on warm-white glass surfaces with sufficient contrast.
- Reduced-motion media preference disables nonessential transitions and animation.
- Mobile navigation retains access to all destinations through horizontal scrolling.

## Pages Lightly Touched

- Global app shell: migrated to `AppShell` and `CommandBar`.
- All existing pages: receive the shell only; their internal page design and workflows remain intact.
- All Leads message quick view: migrated from the legacy backdrop to `GlassModal`.

No full Dashboard or Lead Profile redesign was performed in this phase.

## Manual Browser Verification

Verified against the running local app at `http://127.0.0.1:5173/`:

- Desktop at 1440 x 900: shell and sidebar render correctly; document width equals viewport width.
- Mobile at 390 x 844: no document or main-content horizontal overflow.
- Lead Automation loads with the new shell.
- All Leads loads all 59 lead cards.
- Full Lead Profile opens successfully from All Leads.
- Message quick-view modal opens and closes with Escape.
- No `[object Object]` or raw JSON appears in checked screens.
- Existing content remains readable and operable.

Visual result: a warm-white command surface with a floating monochrome navigation rail, compact glass command bar, charcoal quick action, restrained coral urgency, and sparse cyan intelligence cues. Existing page content remains visually secondary to the shell rather than being force-redesigned.

## Command Results

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

## Compatibility Risks

- Legacy pages still carry their prior local styles; later page redesign phases should migrate them incrementally to the new primitives rather than layering more overrides.
- Ask InoLead, notifications, global search, and user menu are prepared shell placeholders and are not wired to new behavior in this phase.
- Deck components are compiled and ready but intentionally not populated on existing pages until their dedicated redesign phases.
- Older print selectors target the legacy shell; overlay print hiding was added, while full print-shell refinement remains a later concern.

## Deliberately Deferred

- Full Dashboard redesign
- Full Lead Profile redesign
- Company Profile redesign
- Automation page redesign
- Meetings, Emails, Reports, and Settings redesign
- Wiring global search and Ask InoLead
- Notification/risk center behavior
- User/settings menu behavior
- Live Decision Brief Deck placement
- Live Lead and Company Deck placement
- New backend helpers or API contract changes
