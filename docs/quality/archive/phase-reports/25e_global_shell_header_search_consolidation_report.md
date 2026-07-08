# Phase 22E - Global Shell Header & Search Consolidation Report

## Scope

- Cleaned the shared shell header so it shows only the active page title, the global search, Ask InoLead, notifications, and a compact language toggle.
- Removed the redundant shared-header Settings gear while preserving the sidebar Settings navigation and route.
- Consolidated duplicate page-level search bars on All Leads, Companies, and Conversations into the global header search.
- Kept page-scoped filters and view controls because they narrow the current workspace rather than duplicate global search.

## Files Changed

- `frontend/src/app/App.tsx`
- `frontend/src/components/layout/AppShell.tsx`
- `frontend/src/components/layout/CommandBar.tsx`
- `frontend/src/components/messages/ConversationFilters.tsx`
- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/pages/CompaniesPage.tsx`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/styles/premium-shell.css`
- `frontend/src/styles/all-leads.css`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/styles/conversation-workspace.css`
- `docs/quality/25e_screenshots/dashboard-header.png`
- `docs/quality/25e_screenshots/all-leads-header.png`
- `docs/quality/25e_screenshots/companies-header.png`
- `docs/quality/25e_screenshots/conversations-header.png`
- `docs/quality/25e_screenshots/mobile-dashboard-header.png`

## Commands Run

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.
- `npm run dev` - frontend served at `http://127.0.0.1:5174/` because 5173 was already in use; backend dev process reported `EADDRINUSE` on `127.0.0.1:4100`, indicating an existing backend was already occupying the local API port during visual verification.
- Playwright visual/header verification - initial sandbox launch failed on macOS MachPort permission, rerun outside sandbox passed.

## Visual Verification

Screenshots were captured for:

- Dashboard header at 1440x900.
- All Leads header at 1366x768.
- Companies header at 1280x800.
- Conversations header at 1024x768.
- Mobile Dashboard header at 390x844.

Playwright checks confirmed:

- No `.userMenuButton` Settings gear remains in the shared header.
- No shared-header workspace eyebrow remains.
- Header language toggle renders as `EN` in English mode.
- Ask InoLead and notifications remain reachable.
- `document.documentElement.scrollWidth` matched `innerWidth` for all checked viewports.
- Removed duplicate page search placeholders from All Leads, Companies, and Conversations.
- `/` opens Global Search from the page body.
- `/` does not open Global Search while focus is inside an input or select.

## Compatibility And Safety

- No backend behavior, migrations, SQLite data, Google integrations, or environment files were changed.
- `WebAdress` was not renamed or touched.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No AI-on-load, AI-on-keystroke, or auto-send behavior was introduced.
- The existing Lead Automation picker search remains because it is a modal picker scoped to an explicit user action, not a duplicate page-level core search bar.

## Risks

- Global search remains lead-oriented in its visible placeholder text (`Search leads`), matching the existing copy source. Broader global search copy can be adjusted in a future copy pass if desired.
- Conversations now relies on global search for text lookup and retains only channel filtering locally.

## Deferred Work

- No Companies/Profile layout, Content Quality, dashboard card, backend, migration, or Google integration work was included in this phase.
