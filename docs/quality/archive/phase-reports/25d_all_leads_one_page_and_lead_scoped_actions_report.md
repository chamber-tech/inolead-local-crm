# Phase 22D Report - All Leads One-Page UX & Lead-Scoped Actions Fix

Date: 2026-07-07

## Scope

Focused corrective UX/workflow phase for the All Leads page only:

- Fixed Deck, Table, and fast-filter horizontal overflow risks.
- Removed the persistent desktop left filter column.
- Moved advanced filters into a drawer opened from the Filters button.
- Made fast filters clickable and stateful.
- Fixed lead-scoped Follow up and Open reply actions.

No Content Quality, Companies, Company Profile, global shell/header redesign, backend schema, migration, Google integration, Gmail send, Calendar event, Meet link, AI-on-load, auto-send, or `legacy-pages.tsx` work was performed.

## Source-Truth Preflight

Read before implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/26_github_publication_preflight_report.md`
- `docs/quality/25c_r_lead_picker_and_sidebar_ia_fix_report.md`
- `docs/quality/15_all_leads_redesign_report.md`
- `docs/quality/15b_all_leads_company_truth_report.md`
- Attached Phase 22D request text

## Visual Problem Summary

The user review identified a broken desktop Deck layout, page/table/filter horizontal scrolling, duplicate count noise, a persistent left filter rail that wasted width, and lead actions that routed to generic or wrong destinations.

## Files Inspected

- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/components/leads/LeadWorkQueue.tsx`
- `frontend/src/components/leads/LeadOperationalCard.tsx`
- `frontend/src/components/leads/LeadViews.tsx`
- `frontend/src/components/leads/LeadFilters.tsx`
- `frontend/src/components/leads/LeadQuickActions.tsx`
- `frontend/src/components/leads/LeadBulkActions.tsx`
- `frontend/src/components/leads/lead-operations.ts`
- `frontend/src/styles/all-leads.css`
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/messages/*`
- `frontend/src/api/leads.api.ts`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/types/lead.ts`
- `frontend/src/types/conversation.ts`

## Files Changed

- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/app/App.tsx`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/leads/LeadFilters.tsx`
- `frontend/src/components/leads/LeadOperationalCard.tsx`
- `frontend/src/components/leads/LeadQuickActions.tsx`
- `frontend/src/components/leads/LeadViews.tsx`
- `frontend/src/styles/all-leads.css`
- `docs/quality/25d_all_leads_one_page_and_lead_scoped_actions_report.md`
- `docs/quality/25d_screenshots/*`

## Deck Root Cause And Final Behavior

Root cause:

- Deck cards inherited a multi-column card grid with minimum track widths and action areas that could push content past the available page width.
- Long lead/company/role text and action clusters had limited responsive containment.

Final behavior:

- Deck uses `auto-fit` with safe `minmax(min(100%, 420px), 1fr)`.
- Cards collapse to one content column when width is constrained.
- Long identity, role, company, and action text wraps/clamps inside cards.
- Actions remain visible and reachable without horizontal page scroll.

## Table Root Cause And Final Behavior

Root cause:

- Table view used an explicit horizontal scroll wrapper and `min-width:1160px`.
- It rendered 11 columns, including lower-priority details, in one dense row.

Final behavior:

- Table is now a structured row/list-table hybrid with no horizontal scroll wrapper.
- Default fields prioritize lead/company/role, priority, queue/action, message/follow-up, intelligence summary, and primary actions.
- Secondary table facts were collapsed into compact text/chips inside the row.
- Breakpoints stack row sections instead of scrolling sideways.

## Fast Filters Root Cause And Final Behavior

Root cause:

- Queue chips were horizontally scrollable and only reset view/query; they did not apply a filter.
- Counts overlapped with status totals and contributed to visual noise.

Final behavior:

- Fast filters wrap in a responsive grid and do not scroll horizontally.
- Clicking a fast filter applies `filters.queue` immediately and shows an active filter chip.
- Clicking the same fast filter toggles it off.
- Counts remain only on queue filters where they describe a meaningful queue population.

## Advanced Filters Final Behavior

- The persistent left filter column was removed from the main layout.
- Filters now open in a `SideDrawer` from the Filters button.
- Active filters render as compact chips near the toolbar.
- Each active chip can be cleared individually.
- Clear all remains available.
- Advanced filters still include priority, category, message, follow-up, company, intelligence, platform, and status.

## Duplicate Counts And Archive/Nurture

- Total leads are shown once in the page header.
- All/Active/Archived status tabs no longer duplicate lead counts.
- Queue counts remain because they are operational fast-filter counts.
- Nurture was removed from visible filters/actions as a fake feature.
- Archive remains supported; Nurture is deferred until a real workflow exists.

## Follow-Up Action Root Cause And Final Behavior

Root cause:

- `onFollowup` in All Leads routed directly to `onNavigate("meetings")`, losing lead context and opening the wrong workspace.

Final behavior:

- Follow up opens an inline All Leads drawer scoped to the selected lead.
- Drawer shows lead name, company/role, current follow-up state, follow-up date input, and note field.
- Save uses the existing `leadsApi.update` path to update `dateToFollowup` and `outreachInternalNote` only after explicit click.
- Open Conversation is a secondary lead-scoped action using typed page state.
- No Calendar event, Meet link, AI generation, or send action is triggered.

## Reply Action Root Cause And Final Behavior

Root cause:

- For the replied queue, `Open reply` mapped to the generic open-lead action, which opened Lead Profile.

Final behavior:

- `Open reply` opens an inline All Leads reply drawer scoped to the selected lead.
- Drawer shows lead name, company/role, recent message context, channel selector, and editable reply text area.
- Save uses the existing `conversationsApi.captureReply` path only after explicit click.
- Open Full Conversation is a secondary lead-scoped action using typed page state.
- No Gmail send, AI generation, auto-send, or Lead Profile navigation occurs on open.

## Lead-Scoped Routing And State

- Added a typed `conversationTarget` state in `App.tsx`:
  - `leadId`
  - `intent`: `reply`, `followUp`, or `viewConversation`
- `ConversationWorkspacePage` accepts `initialLeadId` and `initialIntent`, preselects that lead, and opens the appropriate drawer without generation or send.
- All card/row actions now preserve the selected lead context.

## Visual Verification

Playwright was used locally against Vite on `http://127.0.0.1:5174/`. Backend port `4100` was already occupied by an existing backend, so the new backend process exited with `EADDRINUSE`; the running backend was used for verification.

Screenshots saved under:

- `docs/quality/25d_screenshots/`

Required screenshots captured:

- Deck: `1440x900`, `1366x768`, plus `1280x800`, `1024x768`, `390x844`
- Table: `1440x900`, `1366x768`, plus `1280x800`, `1024x768`, `390x844`
- Fast filters active
- Filter drawer opened
- Follow-up drawer with selected lead context
- Reply drawer with selected lead context

## Horizontal Overflow Checks

Automated Playwright checks passed at all tested viewports:

| Viewport | Deck page overflow | Table page overflow | Table container overflow | Fast filter overflow |
| --- | --- | --- | --- | --- |
| `1440x900` | Pass | Pass | Pass | Pass |
| `1366x768` | Pass | Pass | Pass | Pass |
| `1280x800` | Pass | Pass | Pass | Pass |
| `1024x768` | Pass | Pass | Pass | Pass |
| `390x844` | Pass | Pass | Pass | Pass |

Additional automated checks passed:

- Persistent left filter rail absent.
- Clicking a fast filter changes active filter state.
- Filter drawer opens.
- Follow up does not navigate to Meetings.
- Follow up preserves selected lead context.
- Open reply does not navigate to Lead Profile.
- Open reply preserves selected lead context.
- No sampled `[object Object]`.
- No sampled raw JSON.
- No AI-on-page-load indicator.

Full sanitized verification results:

- `docs/quality/25d_screenshots/verification-results.json`

## Command Results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | Pass |
| `npm run typecheck` | Pass |
| `npm run check` | Pass |
| `npm run build` | Pass |

## Compatibility And Safety

- No backend files changed.
- No migrations added.
- SQLite data was not reset, deleted, migrated, inspected, or copied.
- `WebAdress` was not renamed or edited.
- Google integrations were not modified.
- Gmail send was not triggered.
- Calendar events and Meet links were not created.
- No AI runs on page load, every keystroke, Follow up open, or Reply open.
- `legacy-pages.tsx` was not modified.
- LinkedIn/WhatsApp remain copy-only.
- Generated/improved content remains reviewable/editable.

## Known Risks

- The table is now a structured row/list hybrid; this is intentional to satisfy the no-horizontal-scroll requirement while keeping the Table label.
- Follow-up scheduling updates lead fields through the existing lead update endpoint; a dedicated follow-up scheduling endpoint could better separate timeline note semantics later.
- Conversation workspace lead preselection is page-state based, consistent with the current app, and is not persisted to localStorage.

## Deferred Items

- A real Nurture workflow and filters.
- A dedicated follow-up scheduling API with first-class note/history semantics.
- Virtualized rendering for very large lead datasets.
