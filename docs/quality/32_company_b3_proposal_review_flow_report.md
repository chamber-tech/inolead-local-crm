# Phase 32 - Company B3 and Proposal Review Flow Report

## Scope

Validated and prepared the Company/B3/Proposal working tree changes after the AI Provider Router foundation commit.

This phase covers:
- Review-first company B3 preview/apply workflow.
- Explicit B3 apply endpoint with replacement confirmation.
- Safer B3 upsert parameter binding.
- Proposal draft generation through the backend AI provider router.
- Proposal draft normalization and markdown rendering cleanup.
- Company Profile and Companies UI updates related to B3 review/apply and contact discovery surfaces.

Out of scope:
- SQLite migrations or destructive data changes.
- Frontend provider selection UI.
- AI on page load.
- AI on every keystroke.
- Auto-send or auto-apply behavior.
- Google Docs/Slides/Drive export.
- Gmail/Calendar mutations.
- AWS live smoke tests.

## Files Changed

- `backend/src/db/repositories/b3Profiles.repo.ts`
- `backend/src/routes/companies.routes.ts`
- `backend/src/routes/salesArtifacts.routes.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `frontend/src/api/companies.api.ts`
- `frontend/src/components/companies/CompanyHero.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/pages/CompaniesPage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/styles/company-intelligence.css`
- `frontend/src/types/company.ts`
- `docs/quality/32_company_b3_proposal_review_flow_report.md`

## Validation Notes

- B3 generation can now return a draft preview before applying content.
- Applying a B3 draft is explicit through `/companies/:id/apply-b3`.
- Existing B3 replacement requires explicit replacement confirmation.
- Empty B3 drafts are rejected.
- Proposal draft generation is explicit and uses the backend AI provider router.
- Proposal draft output is normalized before markdown rendering to reduce raw object/string rendering risk.
- No Google artifact creation/export behavior was added.

## Command Results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | Pass |
| `npm run typecheck` | Pass |
| `npm run check` | Pass |
| `npm run build` | Pass |

## Compatibility And Safety

- `WebAdress` was not renamed.
- SQLite data was not reset, deleted, inspected, or destructively migrated.
- No migration was added.
- `.env.local` secrets were not inspected, printed, summarized, copied, or exposed.
- No provider credentials were exposed to frontend code.
- No frontend provider UI was added.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No AI behavior was added to page load, modal open, or keystrokes.
- No auto-send or auto-apply behavior was added.
- LinkedIn and WhatsApp remain copy-only.
- Gmail and Google mutations still require explicit confirmation.

## Known Risks

- Proposal draft generation now depends on the provider router path for proposal draft tasks.
- B3 replacement flow depends on frontend confirmation UX being clear enough before passing `replaceExisting`.
- Remaining All Leads, shell, conversation, and content-quality UI changes are still uncommitted and must be validated separately.

## Deferred Items

- Browser/visual verification for Company Profile B3 workflow if not already captured.
- Validate remaining UI/UX changes in separate phases.
- Re-run AWS live smoke only after AWS account verification and Bedrock model access are fixed.
