# Phase 51G-C3 — Explicit Initiative Promotion & Governed Adoption Foundation

Date: 2026-08-13

Final status: **PASS**

## Objective and Scope

Implement only the explicit, strong-confirmed Initiative-to-Opportunity promotion foundation through one backend route:

`POST /api/digital-transformation/initiatives/:initiativeId/promote`

This phase supports one exact existing Opportunity or one explicitly confirmed new normal Opportunity and an optional exact Lead-to-Opportunity link. It persists immutable promotion provenance and a command audit atomically. It does not implement UI, AI, InoFit adoption, BattleField creation, Timeline activity, external execution, or schema change.

Starting branch: `feat/phase51gc3-explicit-initiative-promotion`

Starting SHA: `caea3d3c619685cb6d3b2b95124f86b4558ffca0`

## Files Created

- `backend/src/db/repositories/digitalTransformationPromotion.store.ts`
- `backend/src/services/digitalTransformationPromotion.commands.ts`
- `backend/src/schemas/digitalTransformationPromotion.schemas.ts`
- `backend/src/routes/digitalTransformationPromotion.routes.ts`
- `backend/src/tests/digitalTransformationInitiativePromotion.test.ts`
- `docs/quality/51gc3_explicit_initiative_promotion_governed_adoption_foundation_report.md`

## Files Updated

- `backend/src/app.ts`
- `backend/src/utils/errors.ts`
- `backend/src/tests/digitalTransformationCorrectiveTestFixture.ts`
- `backend/package.json`
- `package.json`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- `backend/src/db.ts`
- `backend/src/db/digitalTransformationDataFoundationMigration.ts`
- `backend/src/db/digitalTransformationDataFoundationCorrectiveMigration.ts`
- `backend/src/db/battlefieldsCommandSafetyMigration.ts`
- `frontend/src/pages/legacy-pages.tsx`
- all frontend, provider, credential, runtime SQLite, upload, and migration files

No migration, schema marker, table, column, index, or trigger was added by C3.

## Source and Reports Inspected

The mandatory project documents, C1/C2/R2 reports, application registration, error handling, actor and BattleField command services, Intake flow, BattleField and command-safety stores, Opportunity repository, Digital Transformation read/governance stores and services, schemas/routes/tests, both issued Digital Transformation migrations, and current disposable fixtures were inspected fresh. `.env`, `.env.local`, credentials, tokens, provider secrets, authoritative SQLite data, and local uploads were not inspected.

## Contract and Authority Decisions

- `transformation_initiatives` is Initiative authority.
- `company_transformation_map_versions` plus `company_transformation_maps.current_reviewed_version_id` define the exact current reviewed Map precondition.
- Only `candidate` Initiatives are eligible; `excluded` produces `INITIATIVE_NOT_PROMOTABLE`.
- Existing `opportunities` is the only Opportunity authority; there is no title/first/latest/free-text/score/AI selection.
- Existing `opportunity_commercial_strategies` and its exact reviewed Version are Strategy authority.
- Existing `opportunity_leads` is optional Lead-link authority and is never silently overwritten.
- Existing `transformation_initiative_opportunity_links` is immutable promotion provenance. Its unique `initiative_id` enforces one Initiative/one promotion.
- Existing `battlefield_command_audit` remains the sole command replay authority; the promotion idempotency key is matching business provenance, not a second command audit.

## Confirmation, Idempotency, and Atomicity

The strict Zod command accepts only strong explicit confirmation. The create-mode payload explicitly declares `strategy.value = direct_customer`, while expected state asserts that a new Opportunity Strategy authority is absent. No implicit Strategy inference is allowed.

After envelope and actor validation and canonicalization, the supplied-database transaction performs the audit lookup as its first authoritative operation. Exact canonical replay returns the stored receipt before current-state checks. Changed target, Lead, title, reason, actor, or expected state with the same key produces `IDEMPOTENCY_CONFLICT`. A new key for an already promoted Initiative produces `INITIATIVE_ALREADY_PROMOTED`.

Existing mode atomically owns optional Lead insertion, promotion provenance, and audit. Create mode atomically owns Opportunity creation, reviewed Strategy Version 1, Strategy current authority, optional Lead insertion, promotion provenance, and audit. A forced disposable failure after create-mode writes proved total rollback.

## Data and Side-Effect Decisions

- Existing Opportunity title, description, Stage, status, value, currency, and confidence are unchanged.
- Create mode uses deterministic normal defaults `stage = discovery` and `status = open`.
- Create-mode Strategy Version 1 is reviewed `direct_customer`, source `explicit_promotion_creation`, attributable to the normalized actor, with authority row version 1.
- Optional Lead linking does not change `leads.primary_company_id`.
- `action_request_id` on promotion provenance is `NULL`.
- No BattleField, Communication Event, Action Request, attempt, InoFit Version, Proposal, Outreach, Content Quality row, or external mutation is created.
- No AI/provider import, call, or execution occurred.

## Focused and Regression Results

All commands used disposable SQLite fixtures or read/build checks. The authoritative database was not opened or mutated.

- `npm run test:digital-transformation:initiative-promotion`: PASS, 9/9.
- `npm run test:digital-transformation:governance-commands`: PASS, 15/15.
- `npm run test:digital-transformation:runtime-read`: PASS, 13/13.
- `npm run test:digital-transformation-data-foundation`: PASS, 6/6.
- `npm run test:digital-transformation:corrective-remediation`: PASS, 4/4.
- `npm run test:digital-transformation:post-application-audit`: PASS, 10/10.
- `npm run test:digital-transformation:startup-registration`: PASS, 4/4.
- `npm run test:new-battlefield-intake`: PASS, backend 6/6 and frontend 5/5.
- `npm run test:entity-context`: PASS, backend 4/4 and frontend 5/5.
- `npm run test:directory`: PASS, backend 4/4 and frontend 4/4.
- `npm run test:today`: PASS, backend 3/3 and frontend 3/3.
- `npm run test:ia-convergence`: PASS, 4/4.
- `npm run test:battlefields`: PASS, 6/6.
- `npm run test:battlefields:legacy-validation`: PASS, 12/12.
- `npm run test:battlefields:commands`: PASS, 6/6.
- `npm run test:battlefields:review`: PASS, backend 3/3 and frontend 2/2.
- `npm run test:battlefields:workspace`: PASS, backend 6/6 and frontend 4/4.
- `npm run test:battlefields:chat-ui`: PASS, backend 6/6 and combined frontend 8/8.

The prohibited authoritative corrective apply command was not run.

## Mandatory Project Checks

- `npm run lint:structure`: PASS — `Structure lint passed.`
- `npm run typecheck`: PASS — backend TypeScript check and frontend production build passed.
- `npm run check`: PASS — backend TypeScript check and frontend production build passed.
- `npm run build`: PASS — backend TypeScript build and frontend Vite production build passed; 1,698 modules transformed.
- `npm run build --workspace backend`: PASS.
- `git diff --check`: PASS, no output.
- trailing-whitespace grep for this report: PASS, no matches (the grep command returns its normal no-match status).

## Safety Verification

Static and executable tests prove exactly one C3 POST route, supplied-database access, strict identifiers and body validation, sanitized typed errors, no migration/schema statements, no provider dependency, no BattleField creation, no Timeline or InoFit write, no existing Opportunity update, and no Action Request attempt. Generic API errors remain logged; only the narrow typed Promotion errors join existing Digital Transformation logging exclusions.

No authoritative SQLite data or schema changed. No source archive or runtime file was created. No Google, Gmail, Calendar, Meet, Docs, Slides, Drive, Sheets, LinkedIn, WhatsApp, or other external mutation occurred. `WebAdress` was not renamed. Historical FK debt remains outside C3 and was not repaired.

## Known Risks

- Promotion is backend-only; no operator UI currently assembles or reviews this exact command.
- Existing stored Strategy or Map authority corruption is safely rejected but not repaired by C3.
- Opportunity InoFit does not yet adopt the promoted Initiative, so promotion provenance is not itself an offer materialization.
- Historical FK debt remains exactly the separately documented 15 violations and was not touched.

## Deferred Work

- Opportunity InoFit adoption and immutable Version materialization.
- Company and Lead Entry InoFit version adoption.
- Proposal and Outreach generation/provenance.
- Transformation UI and Decision Presentation.
- Any AI drafting or external execution.

## Next Recommended Phase

Phase 51G-C4 — Opportunity InoFit Adoption & Version Materialization.

That phase must begin with fresh source inspection, retain explicit confirmation and immutable provenance, and must not infer an Initiative or silently overwrite existing InoFit content.

## Final Status

Phase 51G-C3: **PASS**.

Phase 51G-C remains incomplete as a whole. No commit or push was performed.
