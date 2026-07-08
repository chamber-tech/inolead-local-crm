# Phase 22F - Companies, Company Profile, B3, Contact Discovery Report

## Scope

- Fixed Companies page priority badge consistency and card alignment.
- Reworked Company Profile into a decision-first structure.
- Reworked Company B3 generation into a modal review workflow.
- Split B3 generation preview from explicit B3 apply.
- Made Contact Discovery company-aware with covered and recommended/missing roles.
- Compacted Company Timeline with recent events first and a full timeline toggle.

Out of scope: All Leads, global shell/header, Content Quality, Google integrations, migrations, `legacy-pages.tsx`, crawler/web discovery.

## Source-Truth Preflight

Read before implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/25e_global_shell_header_search_consolidation_report.md`
- `docs/quality/25d_all_leads_one_page_and_lead_scoped_actions_report.md`
- `docs/quality/25c_r_lead_picker_and_sidebar_ia_fix_report.md`
- `docs/quality/14_company_intelligence_ui_report.md`
- `docs/quality/14b_entity_ui_truth_and_polish_report.md`
- Attached Phase 22F request text.

## User Screenshot Issue Summary

- Company cards showed inconsistent P badge sizing and loose CTA alignment.
- Company Profile was hard to scan because decision, intelligence, contact, timeline, and evidence sections were mixed together.
- Generate B3 showed a raw technical named-parameters error and saved immediately from a button-level loading state.
- Contact Discovery used a generic role list across companies.
- Timeline used too much vertical space.

## Files Inspected

- `frontend/src/pages/CompaniesPage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/components/companies/CompanyHero.tsx`
- `frontend/src/components/companies/CompanyEntryBrief.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/components/companies/index.ts`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/styles/premium-primitives.css`
- `frontend/src/styles/premium-shell.css`
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/api/companies.api.ts`
- `frontend/src/api/leads.api.ts`
- `frontend/src/types/company.ts`
- `frontend/src/types/lead.ts`
- `backend/src/routes/companies.routes.ts`
- `backend/src/db/repositories/b3Profiles.repo.ts`
- `backend/src/db/repositories/sourceEvidence.repo.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/db/accountBasedMigration.ts`

## Files Changed

- `backend/src/routes/companies.routes.ts`
- `backend/src/db/repositories/b3Profiles.repo.ts`
- `backend/src/services/ai/core.ts`
- `frontend/src/api/companies.api.ts`
- `frontend/src/types/company.ts`
- `frontend/src/types/lead.ts`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/components/companies/CompanyHero.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/styles/company-intelligence.css`
- `docs/quality/25f_screenshots/*`
- `docs/quality/25f_companies_company_profile_b3_contact_discovery_report.md`

## Companies Page Badge Root Cause And Fix

Root cause:

- `PriorityChip` lived inside a flexible card header without fixed dimensions or fixed flex behavior.
- Card content height and header alignment could make the pill appear visually inconsistent.
- CTA rows were not anchored consistently at the bottom of cards.

Fix:

- Company card priority chips now use fixed `36px x 24px` dimensions, fixed flex basis, stable border radius, and top alignment.
- Company card main content is a vertical flex column, with CTA actions aligned at the bottom.
- Company name text is contained with ellipsis and card internals avoid horizontal overflow.

## Company Profile Layout Root Cause And Final Structure

Root cause:

- Company Profile rendered many unrelated modules in one long sequence and a mixed split grid.
- Missing intelligence, relationship coverage, discovery, B3/InoFit, timeline, and evidence competed for attention.

Final structure:

- Top zone: company hero, status chips, known leads, primary actions.
- Main decision zone: Company Entry Brief and Account Intelligence Card.
- Operational intelligence zone: completion stack and data quality/audit.
- Relationship zone: Known Contacts and Contact Discovery Plan.
- Artifact zone: B3 and Company InoFit.
- Activity zone: Compact Timeline and Source Evidence launcher.

## B3 Named-Parameters Root Cause And Fix

Root cause:

- The error text is emitted by `better-sqlite3`.
- The B3 save path used the shared `b3ProfilesRepo.upsert` write path during generation, and the old implementation used positional binding in a path that is adjacent to named SQL usage elsewhere. The fix removes that ambiguity for B3 writes by using a single named-parameter object.
- The previous Company Profile flow also called generate-and-save directly, so any backend write error surfaced immediately in the UI as raw technical text.

Fix:

- `b3ProfilesRepo.upsert` now binds a single named object.
- `POST /companies/:id/generate-b3` supports `preview: true` and returns a draft without writing.
- `POST /companies/:id/apply-b3` is the only Company Profile apply path.
- Existing B3 replacement requires `replaceExisting: true`.
- The frontend maps any remaining named-parameters error to a user-facing B3 workflow message.

## B3 Workflow Before/After

Before:

- Clicking Generate B3 ran generation from a page action.
- Loading state lived on the button.
- Generated B3 was saved immediately.
- Existing B3 could not be regenerated from a review workflow.

After:

- Clicking Generate B3 opens a modal.
- Setup state explains the workflow.
- Generating state appears inside the modal.
- Generated B3 appears in editable snapshot/card/confidence/evidence-limitation fields.
- Apply requires an explicit button click.
- Existing B3 replacement requires an explicit confirmation checkbox.
- Closing/canceling the modal leaves profile B3 unchanged.

## Contact Discovery Before/After

Before:

- Contact Discovery used one static list: CEO/MD, Operations, Digital Transformation, CFO, Business Development.
- It did not check known company contacts.
- It could recommend already-covered roles.

After:

- Role templates are selected from company context such as banking/fintech, government/public sector, real estate, or default.
- Known leads are checked against role keywords.
- Covered roles show the matching person.
- Missing useful roles are shown as Recommended or Missing.
- Copy search remains only for uncovered roles and includes company context.
- No crawler or external search was added.

## Timeline Before/After

Before:

- Timeline showed up to eight events directly and could consume excessive vertical space.

After:

- Timeline shows the most recent four events first.
- The list is compact and fixed-height scrollable.
- `View full timeline` reveals all returned events when more exist.

## Visual Verification

Playwright ran against Vite at `http://127.0.0.1:5174/`. Backend port `4100` was already occupied by an existing local backend during dev startup. B3 generation screenshots used Playwright route mocks to avoid running AI or saving B3 during verification.

Screenshots captured:

- `docs/quality/25f_screenshots/companies-1440.png`
- `docs/quality/25f_screenshots/companies-1366.png`
- `docs/quality/25f_screenshots/company-profile-1440.png`
- `docs/quality/25f_screenshots/company-profile-1366.png`
- `docs/quality/25f_screenshots/b3-workflow-setup.png`
- `docs/quality/25f_screenshots/b3-workflow-generating.png`
- `docs/quality/25f_screenshots/b3-workflow-review.png`
- `docs/quality/25f_screenshots/company-profile-1440-contact-discovery.png`
- `docs/quality/25f_screenshots/company-profile-1440-compact-timeline.png`

Automated checks confirmed:

- Companies page no horizontal overflow at `1440x900` and `1366x768`.
- First 12 visible priority badges measured `36x24`.
- Company Profile no horizontal overflow at `1440x900` and `1366x768`.
- Contact Discovery rendered both `Covered` and `Recommended` states.
- Compact Timeline rendered a `View full timeline` affordance.
- B3 workflow setup, generating, and review states rendered in the modal.
- B3 draft was not applied before clicking Apply.
- No sampled `[object Object]`.
- No sampled raw JSON.

## Command Results

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.

## Compatibility And Safety

- No migrations were added.
- SQLite data was not reset, deleted, or destructively migrated.
- `WebAdress` was not renamed or touched.
- `.env.local` secrets were not printed, copied, or summarized.
- No frontend token/secret exposure was added.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No Google integration code was changed.
- No AI runs on page load, modal open, or keystroke.
- No auto-send behavior was added.
- B3 generation remains explicit and reviewable.

## Known Risks

- Live AI B3 generation was not invoked during visual verification to avoid generating content or mutating runtime data. The UI workflow and backend compile path were verified; the screenshot states were mocked.
- Contact Discovery role matching is deterministic and keyword-based. It is now company-aware, but future phases may want a persisted target-role model for crawler handoff.

## Deferred Items

- Actual crawler/contact-finder implementation.
- Persisted contact-discovery role records.
- Dedicated full timeline drawer.
- Company/Profile work beyond the scoped layout and workflow fixes.
- Content Quality review for B3 drafts.
