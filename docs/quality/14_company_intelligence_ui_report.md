# Phase 11: Company Intelligence UI

Date: 2026-06-28

## Outcome

InoLead now exposes the account-based model through a functional Companies navigation item, a searchable company deck/list, and a dedicated Company Intelligence Cockpit. Company B3 and Company InoFit remain company-owned and are never generated on page load.

## Files Changed

Frontend:

- `frontend/src/pages/CompaniesPage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/components/companies/CompanyHero.tsx`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/components/companies/index.ts`
- `frontend/src/api/companies.api.ts`
- `frontend/src/types/company.ts`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/components/layout/AppShell.tsx`

Backend additions:

- enriched additive response fields on `GET /api/companies`
- expanded cached context on `GET /api/companies/:id`
- `GET /api/companies/:id/source-evidence`
- `GET /api/companies/:id/timeline`

Existing generation endpoints were reused without changing their explicit-action behavior.

## APIs Used

- `GET /api/companies`
- `GET /api/companies/:id`
- `GET /api/companies/:id/leads` through the account detail response
- `GET /api/companies/:id/entry-brief`
- `POST /api/companies/:id/generate-b3`
- `POST /api/companies/:id/generate-inofit`
- `GET /api/audit/intelligence/items`
- `GET /api/companies/:id/source-evidence`
- `GET /api/companies/:id/timeline`

## Companies Page

- Displays all account records in a primary deck view and secondary compact list.
- Supports search plus high-priority, known-lead, contact-discovery, missing-B3, and missing-InoFit filters.
- Cards expose account identity, relationship coverage, B3/InoFit state, opportunity, next action, and explicit actions.
- The table does not dominate the experience.

## Company Profile

- Starts with company identity/actions followed immediately by Company Entry Brief.
- Shows executive account summary, relationship map, company audit status, B3 carousel, Company InoFit map, contact discovery, timeline, and collapsed source evidence.
- Missing optional data resolves to a compact empty state and never raw JSON.

## Decision Modules

Company Entry Brief shows the main opportunity, best entry person, entry strategy, offer guidance, avoid guidance, next action, and cached confidence.

Relationship Map shows known leads with role, priority, contacted/replied/message-ready state, best-entry highlighting, and Open Lead behavior.

Company B3 is explicitly labeled company-level intelligence. Full B3 remains in a modal. Missing B3 has an explicit generation CTA.

Company InoFit is a separate company-owned offer map. Generation remains disabled until B3 exists and occurs only after a user click.

Contact Discovery includes ordered target roles and copyable company-specific search queries. It performs no web crawling.

Audit status is compact and opens the complete company findings in a drawer. Source evidence is hidden by default.

## Validation

Live SQLite read validation confirmed:

- 38 companies are returned by the enriched account query.
- company-to-lead relationships remain readable;
- priority, known-lead count, B3 state, and InoFit state are computed without modifying data;
- the current dataset contains no company-only record and no active company B3 record, so those two visual branches were validated through guarded empty-state code rather than claimed as live-record visual tests;
- one active Company InoFit record is detected.

Quality commands:

- `npm run lint:structure`: PASS
- `npm run typecheck`: PASS
- `npm run check`: PASS
- `npm run build`: PASS

The in-app browser automation connection timed out while selecting the open tab. No screenshot-based pass is claimed. Static responsive rules, route wiring, production rendering compilation, and database/API query contracts were verified.

## Known Risks

- Account priority is currently derived from the highest linked-lead score because the company schema has no dedicated priority field.
- Timeline is assembled from available relationship, outreach, meeting, and evidence events rather than a dedicated event-sourcing table.
- Companies with many contacts show the first six ranked records in the compact map; a future full relationship drawer can expose all contacts.
- Existing B3/InoFit generation depends on the configured AI provider and authentication only after explicit user action.

## Deliberately Deferred

- Opportunities navigation and dedicated opportunity profile.
- All Leads, Automation, Meetings, Emails, Reports, and Settings redesign.
- Web crawling or automatic contact discovery.
- Automatic company B3/InoFit refresh.
- Changes to Google OAuth, Sheets, Gmail, Calendar, Meet, SQLite data, or `WebAdress` compatibility.
