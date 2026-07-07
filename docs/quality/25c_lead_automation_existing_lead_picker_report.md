# Phase 22C Report — Lead Automation Existing Lead Picker

Date: 2026-07-02

## Scope

This phase was a focused UI/UX improvement for the existing CRM lead selector inside the Lead Automation page. The old native dropdown in the "Run with saved context" panel was replaced with a lightweight floating searchable picker.

No backend business logic, schema, migrations, Google integrations, Google Sheets compatibility, `WebAdress` compatibility, SQLite data, AI generation behavior, auto-send behavior, or `legacy-pages.tsx` behavior was changed.

## Files Inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/24_codebase_hardening_cleanup_report.md`
- `docs/quality/25_ui_ux_debug_polish_report.md`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/styles/lead-automation.css`
- `frontend/src/api/automation.api.ts`
- `frontend/src/types/lead.ts`

Note: the attached Phase 22D prompt described sidebar IA cleanup, but the active user request and screenshots in this turn were specifically about the Lead Automation existing-lead picker. This report follows the active request.

## Files Changed

- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/styles/lead-automation.css`
- `docs/quality/25c_lead_automation_existing_lead_picker_report.md`

## UX Problem Summary

The previous selector used a native `<select>` with long one-line option labels. That made the picker hard to scan, difficult to search, poor for larger lead counts, and visually inconsistent with the premium command-style UI.

## Implemented Picker Behavior

- Added `ExistingLeadPicker` as a local lightweight component inside `LeadAutomationPage.tsx`.
- The closed field now shows:
  - primary line: selected lead name
  - secondary line: selected company and/or role
- The open state renders a floating anchored popover with a search input and structured result rows.
- Selecting a row still only sets `selectedLeadId`.
- The existing "Start reviewed run" button remains the only trigger for research; no auto-run was added.

## Sorting Behavior

- Leads are sorted alphabetically by `lead.name` by default using `localeCompare` with base sensitivity.
- Sorting is client-side only and does not change backend/API behavior.

## Search Behavior

Search matches:

- lead name
- company
- role / job title

The search is local and memoized with `useMemo`. No AI call or backend search call runs while typing.

## Scalability Behavior

- The floating result panel has a bounded max height and internal scroll.
- Result rows are compact and two-line, avoiding long flat option text.
- Long names, company names, and role text truncate safely inside the picker instead of widening the layout.
- The popover is anchored to the picker field, right-aligned to avoid the previous wide dropdown spilling across the page.

## Keyboard / Accessibility Behavior

- The picker opens on click and focus.
- The trigger exposes `aria-haspopup="listbox"` and `aria-expanded`.
- The list uses `role="listbox"` and rows use `role="option"`.
- Keyboard behavior:
  - Enter / Space / ArrowDown opens from the trigger.
  - ArrowDown / ArrowUp moves through filtered results from the search field.
  - Enter selects the active result.
  - Escape closes the popover.
- The search input has an accessible label.

## Compatibility / Safety Decisions

- No API contract changed; `automationApi.listLeads()` still provides the same lead array.
- No backend route or service was changed.
- No schema or migration was added.
- No Google integration files were touched.
- `WebAdress` was not renamed or edited.
- `.env.local` was not inspected or exposed.
- No generated content, email, Google Calendar event, Meet link, Google file, or external mutation was created.

## Command Results

All required commands passed:

| Command | Result |
|---|---|
| `npm run lint:structure` | Pass |
| `npm run typecheck` | Pass |
| `npm run check` | Pass |
| `npm run build` | Pass |

## Known Risks

- The picker is intentionally lightweight and not virtualized. It should scale better than the native dropdown through search and scroll, but extremely large lead lists may eventually benefit from virtualization.
- Full Browser/viewport QA was not included in this focused implementation report; prior Browser runtime instability is documented in `docs/quality/25b_ui_ux_browser_verification_report.md`.

## Deferred Items

- Shared reusable command-combobox primitive for other pages.
- Virtualized lead list for very large CRM datasets.
- Broader Lead Automation layout redesign.
- Sidebar IA cleanup from the attached Phase 22D prompt.
