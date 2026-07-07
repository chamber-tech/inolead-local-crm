# Phase 13B - Lead Automation Studio UI Layout Fix

## Screenshot and Manual Issue Summary

The supplied review screenshots showed four related failures in the existing-lead review state:

- The sticky global Command Bar allowed long workflow content to pass visibly underneath it.
- The 300px sticky right rail appeared to float over opportunity and outreach content.
- Long opportunity copy forced cards beyond the intended main-column width.
- Save to CRM could be pressed before the existing-lead overwrite confirmation, producing a red error banner while the required checkbox was far below the current viewport.
- The overwrite checkbox inherited broad input geometry and appeared stretched across the card.

## Files Changed

- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/styles/lead-automation.css`
- `frontend/src/styles/premium-shell.css`
- `docs/quality/16b_lead_automation_ui_layout_fix_report.md`

No backend automation, Google integration, Google Sheets, `WebAdress`, Dashboard, All Leads, Lead Profile, Company Profile, or legacy page behavior was changed.

## Command Bar Overlap Fix

Lead Automation now opts the global Command Bar into normal document flow using a page-scoped `:has(.leadAutomationStudio)` shell rule. The bar no longer remains sticky over the long automation review surface. The routed main container also clips horizontal overflow and retains normal responsive padding.

Browser geometry confirmed:

- Command Bar computed position: `relative`
- Command Bar bottom: 70px
- Lead Automation title top: 94px

The title, subtitle, top actions, and stepper therefore begin below the Command Bar with a measurable 24px gap.

## Grid and Right-Rail Overlap Fix

The review workspace now uses:

- `minmax(0, 1fr)` for the main column
- `minmax(320px, 360px)` for the right rail
- a 24px desktop gap, reduced to 16px at narrower laptop widths
- explicit `min-width: 0`, `max-width: 100%`, and inline containment on structural children

The rail remains sticky only inside its own track and uses a 12px top offset because the Command Bar is no longer sticky on this page. At widths below 980px, the rail becomes static and moves below the main content. Rail cards have consistent width and cannot overflow their track.

Opportunity rows now use a bounded two-column grid. Long titles wrap, descriptions clamp to two lines, and no row can expand behind the rail. Outreach text uses pre-wrapping and safe word wrapping.

## Save Confirmation UI Fix

The broken full-width label was replaced with a dedicated confirmation card containing:

- `Confirm CRM update` title
- concise replacement explanation
- standard 18px custom checkbox
- `I understand and want to update this CRM lead.` label
- restrained replacement warning
- `Review draft` secondary action
- `Save to CRM` primary action

Save remains disabled until the checkbox is selected. The command-row action now scrolls to the confirmation card instead of attempting a premature save. The old confirmation error is cleared and no longer appears as a red page-level alert.

## Stepper and Responsive Behavior

- Desktop keeps all eight steps in one compact horizontal track.
- Labels wrap within their step instead of overflowing.
- At narrower widths, the stepper becomes horizontally scrollable inside its own container.
- The page itself remains horizontally contained.
- Below 980px, the workspace becomes one column and the rail becomes a three-card row.
- Below 760px, main cards and rail stack into one column, identity fields use two columns, and confirmation actions share available width.

## Manual Browser Verification

The local in-app browser was used after the CSS hot update.

| Viewport | Result |
| --- | --- |
| 1440 x 900 | PASS: page width equaled client width; Command Bar relative; title below bar; stepper contained. |
| 1366 x 768 | PASS: page width equaled client width; no horizontal page overflow; title and stepper visible. |
| 1280 x 800 | PASS: page width equaled client width; Command Bar bottom 70px and title top 94px; stepper internally scrollable. |
| Mobile breakpoint | PASS at browser minimum 480 x 844: one-column start layout, mobile Command Bar layout, internal stepper scrolling, no page overflow. The browser controller clamps its minimum width to 480px; the 390px behavior is covered by the same `max-width: 760px` CSS rules. |

Additional checks:

- Browser console errors: none.
- Page-level horizontal overflow: none at every measured viewport.
- No raw JSON or `[object Object]` rendering was introduced.
- Drawer behavior and functional automation handlers were unchanged.
- The existing screenshot review state was used to validate the final-state structural fixes; no AI run was triggered during layout QA.

## Command Results

- `npm run lint:structure` - PASS
- `npm run typecheck` - PASS
- `npm run check` - PASS
- `npm run build` - PASS

## Known Risks

- The browser automation surface enforces a minimum 480px CSS viewport, so 390px was validated through the active mobile breakpoint and containment rules rather than a literal 390px browser capture.
- Very long generated content remains intentionally summarized in cards and must be reviewed in the existing drawer.

## Deliberately Deferred

- Phase 14 and all later phases.
- Any change to automation generation logic or persistence.
- Automatic message sending.
- Google OAuth, Vertex AI, Sheets, Calendar, or Gmail changes.
- Product-wide Command Bar behavior; the non-sticky correction is scoped only to Lead Automation.
- Redesigns of Dashboard, All Leads, Lead Profile, Company Profile, or legacy pages.
