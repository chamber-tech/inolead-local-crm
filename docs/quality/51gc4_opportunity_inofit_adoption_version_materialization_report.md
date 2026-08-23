# Phase 51G-C4 — Opportunity InoFit Adoption & Version Materialization

Date: 2026-08-13

Corrective authority-integrity pass: 2026-08-23

Final status: **PASS**

## Scope

Implement exactly one backend mutation route for explicit human-reviewed Opportunity InoFit adoption:

`POST /api/digital-transformation/opportunities/:opportunityId/inofit/adopt`

Starting branch: `feat/phase51gc4-opportunity-inofit-adoption`

Starting SHA: `20b22e43b3cc6da5c9f77104b0c9720b8a5d3de2`

No frontend, AI drafting, provider call, schema migration, authoritative database mutation, Proposal, Outreach, BattleField, Timeline, Stage, or external action was in scope.

## Files Created

- `backend/src/db/repositories/digitalTransformationInoFitAdoption.store.ts`
- `backend/src/services/digitalTransformationInoFitAdoption.commands.ts`
- `backend/src/schemas/digitalTransformationInoFitAdoption.schemas.ts`
- `backend/src/routes/digitalTransformationInoFitAdoption.routes.ts`
- `backend/src/tests/digitalTransformationOpportunityInoFitAdoption.test.ts`
- `docs/quality/51gc4_opportunity_inofit_adoption_version_materialization_report.md`

## Files Changed

- `backend/src/app.ts`
- `backend/src/utils/errors.ts`
- `backend/src/db/repositories/inofitOffers.repo.ts`
- `backend/src/db/repositories/digitalTransformation.store.ts`
- `backend/src/services/digitalTransformationRuntime.service.ts`
- `backend/src/services/accountAutomation.service.ts`
- `backend/src/routes/leads.routes.ts`
- `backend/src/tests/digitalTransformationRuntimeRead.test.ts`
- `backend/package.json`
- `package.json`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Deliberately Unchanged

- `backend/src/db.ts`
- `backend/src/db/digitalTransformationDataFoundationMigration.ts`
- `backend/src/db/digitalTransformationDataFoundationCorrectiveMigration.ts`
- `backend/src/db/battlefieldsCommandSafetyMigration.ts`
- `frontend/src/pages/legacy-pages.tsx`
- all frontend, migration, provider, credential, authoritative SQLite, upload, Proposal, Outreach, Timeline, and BattleField files

## Authority and Versioning Semantics

The exact immutable `transformation_initiative_opportunity_links` row is adoption source. Opportunity, Company, Initiative, Map, current Strategy, Capability Library, and Playbook scope are validated without first/latest/title/free-text/AI selection. A source Map may be `reviewed` or `superseded`; draft and archived Maps are rejected. Historical deprecated Library/Playbook references remain valid when their exact Map chain is intact.

`inofit_offers` remains the scoped current authority and compatibility materialization. `inofit_offer_versions` is immutable history. The command appends the next Version number scoped to the exact parent, sets `parent_version_id` to the exact prior current pointer, stores full transformation provenance fields, CAS-switches the parent pointer, copies exact Version offer/confidence, increments `version_row_version` once, and updates `updated_at`. Historical Versions are never updated.

## New and Legacy Parent Semantics

When no parent exists, one active opportunity-scope parent is created with exact Opportunity/Company scope and zero/null pointer state, then Version 1 is materialized in the same transaction.

A legacy unversioned parent retains its ID. Its legacy text is not fabricated into a historical Version. If old compatibility creation omitted Company ID, the explicit adoption assigns the exact Opportunity Company before Version insertion. Explicit reviewed content becomes Version 1 and the new compatibility materialization.

An existing governed parent must have an exact pointer, exact parent/opportunity scope, and materialization equal to its current Version. Orphan governed history, cross-scope pointers, and drift are rejected without repair.

The corrective pass enforces the complete legacy/governed state relationship before any Version creation. `current_version_id = NULL` is valid only when `version_row_version = 0`; a non-null governed pointer requires `version_row_version >= 1`. The Zod expected-state contract rejects a client-described null-pointer/non-zero-CAS or governed-pointer/zero-CAS state. `version_row_version` remains an optimistic-concurrency counter and is not required to equal `version_number`.

For an existing governed parent, C4 now validates the exact current Version before append: pointer identity, parent ownership, exact route Opportunity, required Map/Initiative/Strategy/Library/Playbook provenance, null opportunity-scope source Version, exact Company-owned reviewed/superseded Map, Initiative-to-Map relation, Strategy-to-Opportunity relation, Map/Version Library and Playbook equality, Playbook-to-Library relation, and exact parent offer/confidence materialization. Corrupted persisted history returns `DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION`; it is never normalized, reset, backfilled, or repaired by advancing the pointer.

## Evidence and Provenance

Evidence JSON is backend-built from only exact Initiative Claim/Evidence records. Title, statement, excerpt, confidence context, source fields, and hashes are bounded. No document, arbitrary client JSON, provider payload, or invented evidence is stored.

Backend-owned provenance records source `explicit_opportunity_inofit_adoption`, exact Promotion, original Promotion Strategy, adopted current Strategy, Map, Initiative, Library, Playbook, and command source. Raw evidence/provenance JSON is not returned in the receipt.

The exact immutable Promotion's stored historical `strategy_version_id` is independently loaded and required to belong to the same exact Opportunity before it is copied into provenance. A corrupted historical Strategy scope is rejected before parent or Version mutation; the historical reference is not replaced with the current Strategy.

## Idempotency and Atomicity

After strict body validation and actor normalization, audit lookup is the first authoritative operation in the supplied-database transaction. Exact retry returns the recorded Version receipt before current-state checks, including after pointer, Strategy, or Map changes. Changed canonical content with the same key returns `IDEMPOTENCY_CONFLICT`.

Parent creation, exact Company assignment for a legacy parent, Version append, CAS materialization, and audit are one transaction. A forced failure after Version insertion proved zero partial parent, Version, pointer, CAS, or audit state.

## Legacy Writer Compatibility

`inofitOffers.repo.ts` is now a supplied-database factory while preserving its global compatibility export. Company and Lead Entry behavior remains unchanged. Opportunity upsert continues for absent or ungoverned parents. When a governed current pointer exists, it performs zero offer/confidence/pointer/CAS mutation and returns `governedCurrentPreserved: true`.

Account Automation and staged Lead persistence inspect this result. They report `pending_confirmation` with an explicit reviewed-adoption requirement and no longer claim that governed Opportunity InoFit was refreshed or saved. The staged path also avoids recording generated Opportunity InoFit evidence for content that was not persisted.

## C1 Read Integration

Planning context immediately returns the adopted Version, exact Initiative, and exact source Map. It retains the adopted reviewed/superseded historical Map when Company authority advances. Runtime validation now also proves the current Version belongs to the exact parent and Opportunity, materialization matches, Strategy belongs to the Opportunity, Map/Library/Playbook relations match, Initiative is on the Map, and opportunity-scope source Version is null. Invalid state produces a sanitized data-contract error and is not repaired.

C1 and C4 now share the same governed-current validity boundary for pointer/CAS, parent, Opportunity, Map, Initiative, Strategy, Library, Playbook, source-Version, and materialization corruption. Disposable fixtures use foreign-key disabling only inside their isolated corruption setup and prove both the C1 read and C4 write reject the same impossible stored state.

## Test Results

- Opportunity InoFit adoption: PASS, 22/22, including null-pointer/non-zero-CAS, governed-pointer/zero-CAS, cross-parent pointer, cross-Opportunity Version, Initiative/Map mismatch, Strategy scope mismatch, Map Library/Playbook mismatch, non-null opportunity source-Version, and Promotion historical-Strategy corruption.
- Initiative Promotion: PASS, 9/9.
- Governance commands: PASS, 15/15.
- Runtime read: PASS, 13/13.
- Digital Transformation foundation: PASS, 6/6.
- Corrective remediation: PASS, 4/4.
- Post-application audit: PASS, 10/10.
- Startup registration: PASS, 4/4.
- New BattleField Intake: PASS, backend 6/6 and frontend 5/5.
- Entity Context: PASS, backend 4/4 and frontend 5/5.
- Directory: PASS, backend 4/4 and frontend 4/4.
- Today: PASS, backend 3/3 and frontend 3/3.
- IA convergence: PASS, 4/4.
- BattleFields: PASS, 6/6.
- BattleFields legacy validation: PASS, 12/12.
- BattleFields commands: PASS, 6/6.
- BattleFields review: PASS, backend 3/3 and frontend 2/2.
- BattleFields workspace: PASS, backend 6/6 and frontend 4/4.
- BattleFields chat UI: PASS, backend 6/6 and combined frontend 8/8.

The prohibited authoritative corrective apply command was not run. All mutation tests used disposable SQLite fixtures.

## Mandatory Checks

- `npm run lint:structure`: PASS.
- `npm run typecheck`: PASS.
- `npm run check`: PASS.
- `npm run build`: PASS.
- `npm run build --workspace backend`: PASS.
- `git diff --check`: PASS, no output.
- report trailing-whitespace scan: PASS, no matches.

## Safety Decisions

No schema, migration marker, table, column, index, trigger, authoritative database row, or source archive was created. `.env`, `.env.local`, credentials, tokens, provider secrets, runtime SQLite data, and uploads were not inspected. No AI/provider, Action Request/attempt, Communication Event, BattleField, Opportunity Stage/status, Proposal, Outreach, Content Quality, Google, LinkedIn, WhatsApp, or other external mutation occurred. `WebAdress` was not renamed. Existing historical FK debt was not repaired.

## Known Risks

- No operator UI currently assembles and reviews the adoption command.
- Existing persisted corruption is rejected but not repaired.
- Company and Lead Entry InoFit remain outside governed Version adoption.
- Legacy automation may still generate candidate content, but it cannot overwrite an already governed Opportunity parent and requires a later explicit adoption.

## Deferred Work

- AI Opportunity InoFit drafting under a separately explicit workflow.
- Company and Lead Entry InoFit governed Version adoption.
- Proposal and Outreach generation/provenance runtime.
- Transformation UI and Decision Presentation.

## Next Recommended Phase

Select the next bounded phase after a fresh source and architecture review. C4 does not infer a numbering-only continuation.

## Final Status

Phase 51G-C4: **PASS**.

Phase 51G-C remains incomplete. No commit or push was performed.
