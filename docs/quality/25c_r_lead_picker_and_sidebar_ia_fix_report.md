# Phase 22C-R Report — Lead Picker Rework + Sidebar IA Cleanup

Date: 2026-07-04

## Scope

Corrective UI/UX phase for the visually rejected Phase 22C implementation:

- Reworked the Lead Automation existing-lead selector from a clipped dropdown/popover into a portal modal picker.
- Cleaned the sidebar information architecture so Lead Automation is a top CTA and primary navigation contains only the approved workspace pages.
- Added Settings Health shortcuts for Audit & Reprocessing and Sync Logs while keeping their routes hidden from the primary sidebar.

No backend behavior, database schema, migration, Google integration, Google Sheets compatibility, `WebAdress`, SQLite data, AI trigger, auto-send flow, or `legacy-pages.tsx` behavior was changed.

## Source-Truth Preflight

Read before implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/25c_lead_automation_existing_lead_picker_report.md`
- `docs/quality/25b_ui_ux_browser_verification_report.md`
- Attached Phase 22C-R request text

The previous Phase 22C was rejected visually because the selector remained an anchored popover inside the Lead Automation layout. It could be clipped by panel stacking/overflow, displayed all leads before search, behaved like a dropdown, and did not scale for real CRM lead counts.

## Files Inspected

- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/styles/lead-automation.css`
- `frontend/src/components/layout/AppShell.tsx`
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/pages/SettingsHealthPage.tsx`
- `frontend/src/styles/settings-health.css`
- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/components/leads/LeadFilters.tsx`
- `frontend/src/styles/all-leads.css`
- `frontend/src/styles/premium-shell.css`
- `frontend/src/components/ui/Overlays.tsx`

## Files Changed

- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/styles/lead-automation.css`
- `frontend/src/components/layout/AppShell.tsx`
- `frontend/src/app/App.tsx`
- `frontend/src/pages/SettingsHealthPage.tsx`
- `frontend/src/styles/settings-health.css`
- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/styles/all-leads.css`
- `frontend/src/styles/premium-shell.css`
- `docs/quality/25c_r_lead_picker_and_sidebar_ia_fix_report.md`
- `docs/quality/25c_r_screenshots/*`

## Lead Picker Root Cause

The old selector was rendered as an absolutely positioned popover inside the existing lead panel. That kept it in the page stacking and overflow context, so it could be clipped/covered. It also returned the full sorted lead list when the search term was empty.

## Lead Picker Final Behavior

- The picker opens as a `GlassModal` rendered through the shared portal overlay.
- The search input autofocuses when opened.
- No leads are shown before a search.
- Results only appear after at least 2 typed characters.
- Results are capped to 30 visible rows.
- Overflow scroll is inside the modal, not the page.
- Selecting a lead only updates `selectedLeadId` and closes the modal.
- `Start reviewed run` remains the explicit action; no automation or AI runs on selection.
- Long lead/company/role text clamps safely. Optional chips stay on desktop and are hidden on narrow mobile rows to avoid crowding.

## Search, Sorting, And Cap

Search matches lead name, account/company, role/title, email, LinkedIn URL, and web address using local client-side filtering only. No AI or backend search is called while typing.

Matches are sorted alphabetically by lead name before filtering. The visible result list is capped at 30. When more matches exist, the modal shows text such as `60 matches, refine your search`.

## Accessibility And Keyboard

- Trigger has `aria-label="Choose an existing CRM lead"` and `aria-haspopup="dialog"`.
- Modal uses the shared dialog primitive with close button.
- Search has `aria-label`, `aria-controls`, and `aria-activedescendant`.
- Result list uses `role="listbox"` and rows use `role="option"`.
- Escape closes.
- ArrowUp/ArrowDown moves through results.
- Enter selects the highlighted result.
- Close button remains reachable.

## Sidebar Old Problem

The primary sidebar mixed core destinations, admin/debug surfaces, and duplicated Lead Automation:

- Quick action was vague.
- Lead Automation appeared both as CTA and primary nav.
- Archive / Nurture, Emails, Audit, and Sync Logs cluttered the primary sidebar.

## Final Sidebar Structure

Top CTA:

- Lead Automation

Primary navigation:

1. Dashboard
2. All Leads
3. Companies
4. Conversations
5. Meetings
6. Proposals

System area:

- Settings

At collapsed widths, the rail becomes icon-only but keeps accessible labels/titles and the same route order.

## Archive / Nurture Handling

Archive behavior and restore actions remain intact. The old `archived` route remains mounted for compatibility, but it is hidden from primary navigation. All Leads now exposes visible status tabs for All, Active, and Archived. Nurture was not invented as a new feature and remains deferred.

## Emails Handling

Emails was removed from the primary sidebar. The existing `emails` route/code remains mounted and hidden for compatibility. No Gmail behavior was added or changed.

## Audit In Settings Handling

Audit was removed from the primary sidebar. Settings Health now includes an `Audit & Reprocessing` shortcut card with an `Open Audit` button that navigates to the existing Audit page. It does not run audit or reprocessing from Settings.

## Sync Logs In Settings Handling

Sync Logs was removed from the primary sidebar. Settings Health now includes a `Sync Logs` shortcut card with a `View Sync Logs` button that navigates to the existing Sync Logs page. Existing safe log drawers/sections remain available. No raw JSON, secrets, or tokens are exposed.

## Route Compatibility Decisions

Hidden routes were not deleted:

- `automation`
- `archived`
- `emails`
- `audit`
- `logs`

This preserves command/search/notification/internal navigation compatibility while cleaning the visible sidebar.

## Visual Verification

The in-app Browser backend was unavailable in this session:

- Browser runtime setup succeeded, but `agent.browsers.get("iab")` returned `Browser is not available: iab`.
- `agent.browsers.list()` returned an empty list.

Playwright was then used locally. A one-off `npm install --no-save playwright` was used for verification only; package files do not contain `playwright` entries. Chromium had to be installed with `npx playwright install chromium`. The Playwright script saved viewport screenshots and `verification-results.json` under:

- `docs/quality/25c_r_screenshots/`

Verified viewports:

- `1440x900`
- `1366x768`
- `1280x800`
- `1024x768`
- `390x844`

Verification summary:

| Viewport | Result |
| --- | --- |
| `1440x900` | Pass |
| `1366x768` | Pass |
| `1280x800` | Pass |
| `1024x768` | Pass, collapsed icon rail |
| `390x844` | Pass, mobile bottom rail |

Automated checks confirmed:

- Modal opens above page content and is not clipped.
- No results before search.
- Results appear after 2 characters.
- Result list capped at 30; sample data showed `60 matches, refine your search`.
- Results are alphabetically sorted by lead name.
- Enter selects the highlighted result.
- Selected lead appears in the closed field.
- Start reviewed run remains visible and separate.
- Primary nav contains only the approved six pages at full widths.
- Collapsed nav contains six primary buttons plus Settings in system nav.
- Audit and Sync Logs are reachable from Settings.
- No sampled `[object Object]` text appeared.

## Command Results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | Pass |
| `npm run typecheck` | Pass |
| `npm run check` | Pass |
| `npm run build` | Pass |

## Safety And Compatibility

- No backend files changed.
- No migrations added.
- SQLite data was not reset, deleted, or migrated.
- `WebAdress` was not renamed or edited.
- Google integrations were not modified.
- `legacy-pages.tsx` was not modified.
- No email, Calendar event, Meet link, Google file, AI generation, or auto-send action was triggered.
- Generated/reviewed content behavior remains explicit and user-reviewable.

## Known Risks

- The picker is client-side filtered. It should handle hundreds of leads through search-first behavior and the 30-result cap, but extremely large datasets may eventually need server search or virtualization.
- At collapsed/sidebar mobile widths, nav labels are icon-only by design; accessible labels and titles are retained.

## Deferred Items

- Shared reusable command-picker primitive for other CRM selectors.
- Virtualized lead search for very large local datasets.
- A real Nurture workspace/tab if product requirements define it later.
