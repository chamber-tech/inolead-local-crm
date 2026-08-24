# Phase 51G-D1 — Governed Transformation Proposal Artifact & Provenance Foundation

Date: 2026-08-24

Final status: **PASS**

## Objective and Scope

Implement one backend-only, explicit, one-click command that adopts human-reviewed Transformation Proposal draft content into the existing Sales Artifact and immutable Artifact Version authorities:

`POST /api/digital-transformation/opportunities/:opportunityId/proposals/adopt`

Starting branch: `feat/phase51gd1-transformation-proposal-provenance`

Exact starting SHA: `3dfd9273e8207ed6d0fbbd4dafb4cb9ea47d2b06`

This phase implements Proposal Artifact creation/append, exact Transformation provenance, legacy writer protection, and C1 planning integration only. It does not implement AI Proposal drafting, Lead Entry InoFit, Outreach, frontend/UI, Timeline integration, export/send behavior, or external execution.

## Files Created

- `backend/src/db/repositories/digitalTransformationProposalAdoption.store.ts`
- `backend/src/services/digitalTransformationProposalAdoption.commands.ts`
- `backend/src/schemas/digitalTransformationProposalAdoption.schemas.ts`
- `backend/src/routes/digitalTransformationProposalAdoption.routes.ts`
- `backend/src/tests/digitalTransformationProposalAdoption.test.ts`
- `docs/quality/51gd1_transformation_proposal_artifact_provenance_foundation_report.md`

## Files Changed

- `backend/src/app.ts`
- `backend/src/utils/errors.ts`
- `backend/src/db/repositories/artifactVersioning.store.ts`
- `backend/src/db/repositories/salesArtifacts.repo.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/db/repositories/digitalTransformation.store.ts`
- `backend/src/services/digitalTransformationRuntime.service.ts`
- `backend/package.json`
- `package.json`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Unchanged

- `backend/src/db.ts`
- `backend/src/db/digitalTransformationDataFoundationMigration.ts`
- `backend/src/db/digitalTransformationDataFoundationCorrectiveMigration.ts`
- `backend/src/db/battlefieldsCommandSafetyMigration.ts`
- `frontend/src/pages/legacy-pages.tsx`
- all frontend, provider, prompt, credential, runtime SQLite, upload, migration, external-integration, Timeline, Stage, and export files

## Source and Report Inspection

The mandatory project documents, BattleFields architecture/data contract, Digital Transformation offer/data contracts, Product IA v3, current status/index, C3/C4 reports, archived Proposal Studio report, application/error boundaries, issued migrations, Artifact repositories/versioning/service/routes/schemas, Digital Transformation read/C4 runtime, Content Quality, BattleField identity/command audit, actor contract, and every backend writer to Artifact parent/current Version/provenance tables were inspected fresh. `.env`, `.env.local`, credentials, tokens, provider secrets, authoritative SQLite data, and uploads were not inspected.

## Proposal Authority Semantics

`sales_artifacts` remains Proposal identity. `artifact_versions` remains immutable content history. `artifact_exports` remains export authority. `artifact_version_transformation_provenance` owns exact Transformation provenance per governed Version, and `artifact_version_transformation_initiatives` owns relational included-Initiative identity. No parallel Proposal, history, Timeline, or quality authority was added.

The strict target union supports a new normal Proposal Artifact or one explicitly identified existing Proposal Artifact. Create mode uses exact Opportunity Company and optionally one exact valid BattleField. Without a BattleField it infers no Lead or engagement. Existing mode requires an approved Proposal type, exact Company, and any stored BattleField to remain a valid exact identity; it rewrites no identity/scope relation.

## Source Opportunity InoFit and Strategy Consistency

Adoption requires one exact current active opportunity-scope `inofit_offers` parent with a non-null current pointer, positive CAS, exact current Version ownership, exact Opportunity/Company scope, exact materialization, complete Map/Initiative/Strategy/Library/Playbook provenance, and null opportunity-scope source Version. An absent or valid legacy unversioned parent returns `OPPORTUNITY_INOFIT_REQUIRED`; corrupted pointer, CAS, history, or materialization returns a sanitized data-contract violation.

The current reviewed Strategy must be `direct_customer`, must match the expected pointer and row version, and must equal the source Opportunity InoFit Version's Strategy. If Strategy advances, Proposal adoption is stale until a new Opportunity InoFit Version is explicitly adopted.

## Historical Map and Included-Initiative Rules

The source Map is always the exact Map stored on current Opportunity InoFit. A reviewed or superseded Map is accepted for reproducibility; draft and archived Maps are rejected. The command never switches to the Company's newer current Map.

Included Initiative IDs are explicit, bounded, non-empty, and unique. The selected source Initiative is mandatory. Every Initiative must be a candidate on the exact source Map. Any additional Initiative must have immutable promotion to the same exact Opportunity and Company. No Initiative is inferred or auto-expanded.

## Artifact Creation, Existing Adoption, and Version Lineage

Create mode creates one existing normal Proposal Artifact with `requested` as its transient in-transaction state, then creates Version 1 and materializes `draft_ready`. Existing mode validates the exact current pointer: null is valid only with zero Version rows, while a non-null pointer must identify a Version belonging to the same Artifact.

A legacy current Version without Transformation provenance remains valid. D1 preserves that Version and Artifact ID, appends Version N+1, and records the exact former pointer as `parent_version_id`; it does not fabricate historical provenance. An existing governed current Version receives full Opportunity, Strategy, Map, Company, InoFit, Library, Playbook, Artifact, and Initiative-relation validation before append. Its parent `content_json`, `markdown_content`, and `content_format` must exactly equal the current Version. Any materialization drift is rejected as `DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION`; append never normalizes, overwrites, or repairs the drift.

Every D1 append stores deterministic compatibility `content_json`, explicit Markdown, trigger `transformation_proposal_adoption`, the command reason, normalized actor ID, empty model, `markdown_legacy`, empty confidence, and null latest quality pointer. Historical Versions remain unchanged.

## Provenance and Single-Current Rule

Every new Version receives exactly one provenance row with exact Artifact/Version, Opportunity, current Strategy, source Map, current Opportunity InoFit Version, Capability Library, Playbook, bounded explicit thesis, and backend-owned bounded provenance. One relational join is inserted for every explicit included Initiative.

For an existing governed current Proposal, its historical Opportunity InoFit reference must resolve to an exact existing opportunity-scope parent and Version for the Proposal Opportunity and Company. The Version must match Proposal Map, Strategy, Capability Library, and Playbook provenance, contain a non-null selected Initiative present in the Proposal Initiative relations, and have a null `source_opportunity_inofit_version_id`. The stored thesis snapshot must be a non-empty bounded string. Impossible sourced historical Opportunity InoFit or empty thesis state is rejected without repair or reconstruction.

Before mutation, current governed candidates are counted for exact Opportunity plus current Opportunity InoFit Version. Zero may proceed; one allows append only to that Artifact and rejects create mode; more than one is a data-contract violation. C1 planning now also rejects persisted ambiguity instead of selecting or silently hiding it.

## CAS, Idempotency, and Rollback

Existing Artifact adoption requires exact expected Artifact ID, current Version pointer, and status. Final materialization uses the same exact pointer/status in its `WHERE` clause; no row-version or timestamp authority was invented.

After strict validation and actor normalization, `battlefield_command_audit` lookup is the first authoritative operation inside the supplied-database transaction. Exact canonical replay returns the recorded bounded receipt before current-state validation, including after Artifact, InoFit, Strategy, or Map changes. Changed content under the same key returns `IDEMPOTENCY_CONFLICT`.

Artifact creation, Version insertion, Proposal provenance, Initiative joins, parent CAS materialization, and command audit are atomic. A forced failure after provenance and Initiative insertion proved rollback of the new parent, Version, provenance, joins, pointer/status/quality materialization, and audit.

## Legacy Writer Compatibility Guard

The central Artifact Version persistence boundary now detects whether an Artifact has any Transformation Proposal provenance history. Once governed history exists, generic content-version writes always fail with `GOVERNED_TRANSFORMATION_PROPOSAL_REQUIRES_EXPLICIT_ADOPTION` and the bounded message directing the operator to explicit adoption. A null current pointer, an unprovenanced current Version, a current Version owned by another Artifact, or provenance whose Artifact does not match the parent cannot reopen the generic path and is never repaired.

Manual content updates, outline Version creation, draft generation persistence, section regeneration, and rollback are protected. Draft generation checks before invoking the existing legacy AI generator. The persistence boundary checks again inside its transaction. Metadata/status-only behavior is unchanged, and non-governed legacy Artifact versioning remains compatible.

The corrective corruption fixtures cover governed parent Markdown, JSON, and format drift; governed history with null, unprovenanced, cross-Artifact, and provenance-mismatched current state; a historical Opportunity InoFit Version with a non-null source Version; and an empty governed thesis snapshot. Every fixture proves zero new Version, provenance, Initiative relation, pointer movement, audit, normalization, or repair as applicable.

## Content Quality and C1 Planning Integration

D1 creates no Content Quality check. The new current Version invalidates the parent quality pointer and materializes `not_checked`. It never marks reviewed, export-ready, exported, or sent. Existing Content Quality and review/export/send gates remain authoritative.

After adoption, C1 planning returns the exact current governed Artifact/Version for the current Opportunity InoFit Version. When InoFit advances, the old Proposal remains historical but is not presented as current for the new InoFit. A later explicit governed Proposal adoption may create the matching current reference.

## Focused and Regression Results

All mutation tests used disposable SQLite fixtures. The authoritative database was not opened or mutated.

- `npm run test:digital-transformation:proposal-adoption`: PASS, 32/32.
- `npm run test:digital-transformation:opportunity-inofit-adoption`: PASS, 22/22.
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

No separate Sales Artifact/Proposal Studio test script is registered. Generic Artifact edit/regeneration/rollback coverage remains in `test:battlefields`, and the new governed-writer behavior is covered directly by the 32 D1 tests.

The prohibited authoritative corrective apply command and provider live smoke tests were not run.

## Mandatory Project Checks

- `npm run lint:structure`: PASS — `Structure lint passed.`
- `npm run typecheck`: PASS — backend TypeScript check and frontend production build passed; 1,698 modules transformed.
- `npm run check`: PASS — backend TypeScript check and frontend production build passed; 1,698 modules transformed.
- `npm run build`: PASS — backend TypeScript build and frontend Vite production build passed; 1,698 modules transformed.
- `npm run build --workspace backend`: PASS.
- `git diff --check`: PASS, no output.
- report trailing-whitespace scan: PASS, no output.

## Safety and Side-Effect Decisions

This phase added no migration, migration marker, table, column, index, trigger, or schema change. No authoritative SQLite database was opened, copied, or mutated. `.env`, `.env.local`, credentials, tokens, provider secrets, runtime data, and uploads were not inspected. No AI/provider call occurred.

No Communication Event, Action Request, attempt, BattleField, Meeting, Artifact export, Lead link, or Content Quality row was created by D1. Opportunity Stage/status and BattleField lifecycle remain unchanged. No Google, Gmail, Calendar, Meet, Docs, Slides, Drive, Sheets, LinkedIn, WhatsApp, or other external mutation occurred. `WebAdress` was not renamed. No source archive or runtime file was created.

## Known Risks

- D1 is backend-only; no operator UI currently assembles and reviews this exact command.
- Existing persisted corruption is rejected but not repaired.
- The Artifact parent has no integer row version, so CAS correctly uses exact current pointer and status as approved.
- Generic metadata/status operations remain available and still depend on existing Proposal Studio quality/export/send rules.
- Historical foreign-key debt remains separately documented and was not changed.

## Deferred Work

- AI Proposal drafting and governed AI-assisted regeneration.
- Governed Lead Entry InoFit adoption.
- Outreach thesis generation, channel drafts, and Communication Event provenance.
- Proposal Timeline integration and BattleField presentation.
- Transformation Decision Presentation and UI.
- Proposal PDF/Google Docs/Slides/export automation.
- Company InoFit governed adoption.

## Next Recommended Phase

Phase 51G-D2 — Governed Lead Entry InoFit Adoption Foundation, after a fresh source and architecture review. It should preserve the exact Proposal-upstream sequence and must not begin Outreach generation or UI work implicitly.

## Final Status

Phase 51G-D1: **PASS**.

No commit or push was performed.
