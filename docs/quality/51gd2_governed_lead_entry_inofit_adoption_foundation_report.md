# Phase 51G-D2 — Governed Lead Entry InoFit Adoption Foundation

Date: 2026-08-24

Final status: **PASS**

Exact starting SHA: `90c26368bb88ea57a3a4bc2d2baa16b438b53d92` (`feat: add governed transformation proposal provenance`)

## Objective and Scope

Implement one bounded backend foundation for explicitly adopting human-reviewed Lead Entry InoFit content from the already governed Opportunity InoFit, Proposal, Strategy, Transformation Map, and persisted P3 authorities. This phase adds no schema, migration, frontend, AI/provider execution, automatic drafting, Content Quality execution, Timeline event, sending, export, or external mutation.

The only new route is `POST /api/digital-transformation/opportunities/:opportunityId/leads/:leadId/entry-inofit/adopt`.

## Files Created

- `backend/src/schemas/digitalTransformationLeadEntryInoFitAdoption.schemas.ts`
- `backend/src/routes/digitalTransformationLeadEntryInoFitAdoption.routes.ts`
- `backend/src/db/repositories/digitalTransformationLeadEntryInoFitAdoption.store.ts`
- `backend/src/services/digitalTransformationLeadEntryInoFitAdoption.commands.ts`
- `backend/src/tests/digitalTransformationLeadEntryInoFitAdoption.test.ts`
- `docs/quality/51gd2_governed_lead_entry_inofit_adoption_foundation_report.md`

## Files Updated

- `backend/src/app.ts`
- `backend/src/utils/errors.ts`
- `backend/src/db/repositories/inofitOffers.repo.ts`
- `backend/src/db/repositories/battlefields.store.ts`
- `backend/src/leads.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/services/meetingLifecycle.service.ts`
- `backend/src/services/briefs/meetingPrepBrief.service.ts`
- `backend/src/services/accountAutomation.service.ts`
- `backend/src/routes/automation.routes.ts`
- `backend/src/domain/digitalTransformationRuntime.models.ts`
- `backend/src/db/repositories/digitalTransformation.store.ts`
- `backend/src/services/digitalTransformationRuntime.service.ts`
- `backend/package.json`
- `package.json`
- `backend/src/tests/battlefields.test.ts`
- `backend/src/tests/battlefieldWorkspace.test.ts`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- No frontend file changed.
- No migration or schema file changed.
- No SQLite database, WAL, SHM, upload, environment, credential, provider, generated, or archive file changed.
- Existing Proposal, Opportunity InoFit, Strategy, Map, P3, Content Quality, Communication Event, Action Request, BattleField, Opportunity Stage/status, export, and external-integration authorities were not replaced.

## Source and Quality Reports Inspected

The mandatory project documents, current status/index, Phase 51G-D1, 51G-C4, C3, C2, C1, BI corrective/audit reports, and relevant archived reports were reviewed. Current source inspection covered application/error routing, `inofit_offers`, `inofit_offer_versions`, Lead persistence and automation callers, Opportunity/Lead relations, P3 persistence, Digital Transformation runtime/store/models, governed Proposal and Opportunity InoFit adoption, migrations, audit/idempotency conventions, and BattleField exact-context reads.

## Architectural and Data-Model Decisions

- Existing `inofit_offers` with `scope_type = 'lead_entry'` is the current scoped authority and compatibility materialization; existing `inofit_offer_versions` is immutable history.
- Identity is exact Lead plus Company. Adoption context additionally requires the exact Opportunity and `opportunity_leads` relation. `leads.primary_company_id` is not authority and is not mutated.
- Current reviewed `direct_customer` Strategy, current governed Opportunity InoFit, exactly one current governed Proposal for that InoFit, and usable persisted P3 are mandatory upstream authorities.
- The full Opportunity InoFit Map, Initiative, Strategy, Capability Library, Playbook, pointer/CAS, materialization, and source chain is validated. Proposal Artifact/Version status, materialization, source, selected-Initiative relation, and bounded thesis are validated.
- Missing parents are created atomically. Legacy unversioned parents adopt Version 1 without fabricated history. Governed parents append N+1 and preserve all historical Versions.
- A valid previous Lead Entry Version may originate from another Opportunity for the same Lead and Company. Historical lineage is validated against that Version's own exact source chain.
- New Version provenance is backend-owned and bounded. It records the exact source Opportunity InoFit, governed Proposal and thesis snapshot, exact relational chain, command source, and deterministic SHA-256 P3 fingerprint. Evidence is bounded and sourced only from stored upstream records.
- Content comes only from the explicit request. No generated content is inferred from P3, Proposal, or Opportunity InoFit.

## Confirmation, Idempotency, and Safety Decisions

- The strict Zod request envelope requires `one_click` confirmation and exact expected Strategy, Opportunity InoFit, Proposal, and Lead Entry parent state.
- `battlefield_command_audit` lookup is the first authoritative transaction operation. Exact replay returns the original bounded receipt before later current-state checks; changed canonical input conflicts.
- Pointer and row-version CAS, Version insertion, parent materialization, and audit commit together. Stale state and injected post-write failure leave no partial mutation.
- The generic Lead Entry writer refuses mutation once any governed Version history exists, including corrupt history with a null current pointer. Ungoverned legacy rows remain compatible.
- Lead update, Account Automation, and `/leads/:id/build-inofit` do not overwrite governed content or claim it was saved. They preserve legacy behavior only for ungoverned authority and otherwise indicate explicit adoption is required.
- No implicit AI execution, automatic stage transition, auto-send, external mutation, or silent overwrite was introduced.

## BattleField Read Integration

BattleField Transformation context may return `leadEntryInoFitVersion` only for the exact current Lead Entry Version whose source Opportunity is the exact BattleField Opportunity and whose complete authority chain is valid. Legitimate absence and a current Version sourced from another Opportunity return null. Corrupted exact-current lineage raises a sanitized data-contract failure. The Transformation Planning DTO is unchanged.

## Exact Company-Scoped Reader Correction

The corrective D2 source review found active legacy readers that selected Lead Entry InoFit by Lead-only latest ordering even though an exact Company context was available. All exact Company-scoped reads now use `scope_type = 'lead_entry'`, exact `lead_id`, exact non-null `company_id`, and `status = 'active'` without first/latest Company inference:

- BattleField lifecycle reads use the exact BattleField Company and return null when no exact active Lead+Company authority exists.
- Sales Artifact context uses its explicit `leadId + companyId`; absent Company produces null rather than another Company's Lead Entry.
- Meeting Lifecycle context uses its explicit Company; absent Company produces null.
- Meeting Prep uses the persisted `meeting.company_id` only for Lead Entry lookup; it does not substitute `leads.primary_company_id` when the Meeting Company is absent.
- Lead list/profile projection uses its explicit primary-Company context and never selects a different or null-Company authority by recency.
- Lead Audit was inspected and deliberately preserved because it already uses the exact `lead_id + primary_company_id`, active status, and no first/latest Company inference.
- D2 adoption/runtime repositories and the generic InoFit repository were inspected and already use exact Company predicates.

A disposable cross-Company fixture creates Lead Entry A for Company A and a deliberately newer/higher-ID Lead Entry B for Company B. Company A's BattleField lifecycle and Transformation context return only A; after A is unavailable, lifecycle context returns null and never falls back to B. Sales Artifact, Meeting Lifecycle, and Meeting Prep are legacy global-database services without a supplied-database seam. Their correction is therefore covered by bounded static SQL verification plus all registered regressions; no broad dependency-injection refactor was introduced. There are no separately registered Meeting or Automation test scripts in the current package manifests. The registered Proposal adoption regression was run.

Additional disposable corruption fixtures independently cover null pointer plus zero CAS with existing history and historical Opportunity, Map, Initiative, Strategy, Capability Library, and Playbook mismatches. Every case returns `DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION` and proves zero Version append, pointer/CAS movement, materialization repair, or audit insertion.

## Migration and Authoritative Data Impact

No migration or executable schema SQL was added. No authoritative SQLite database was opened or mutated. Tests use disposable in-memory/temporary fixtures only. No reset, deletion, backfill, repair, or runtime migration occurred.

## Focused and Regression Results

- `npm run test:digital-transformation:lead-entry-inofit-adoption` — **PASS**, 26/26 tests.
- `npm run test:digital-transformation:proposal-adoption` — **PASS**.
- `npm run test:digital-transformation:opportunity-inofit-adoption` — **PASS**.
- `npm run test:digital-transformation:initiative-promotion` — **PASS**.
- `npm run test:digital-transformation:governance-commands` — **PASS**.
- `npm run test:digital-transformation:runtime-read` — **PASS**.
- `npm run test:digital-transformation-data-foundation` — **PASS**.
- `npm run test:digital-transformation:corrective-remediation` — **PASS**.
- `npm run test:digital-transformation:post-application-audit` — **PASS**.
- `npm run test:digital-transformation:startup-registration` — **PASS**.
- `npm run test:new-battlefield-intake` — **PASS**.
- `npm run test:entity-context` — **PASS**.
- `npm run test:directory` — **PASS**.
- `npm run test:today` — **PASS**.
- `npm run test:ia-convergence` — **PASS**.
- `npm run test:battlefields` — **PASS**.
- `npm run test:battlefields:legacy-validation` — **PASS**.
- `npm run test:battlefields:commands` — **PASS**.
- `npm run test:battlefields:review` — **PASS**.
- `npm run test:battlefields:workspace` — **PASS**.
- `npm run test:battlefields:chat-ui` — **PASS**.

No registered root/backend automation or general Lead test script exists beyond the focused D2 coverage and the listed suites. No corrective apply or provider test was run.

## Mandatory Command Results

- `npm run lint:structure` — **PASS**.
- `npm run typecheck` — **PASS**.
- `npm run check` — **PASS**.
- `npm run build` — **PASS**.
- `npm run build --workspace backend` — **PASS**.
- `git diff --check` — **PASS**, no output.
- `git grep -nE '[[:blank:]]+$' -- docs/quality/51gd2_governed_lead_entry_inofit_adoption_foundation_report.md` — **PASS**, no output.

These results were executed fresh for Phase 51G-D2 after documentation updates and were not reused from another phase.

## Manual and Static Verification

- Verified exact route registration and strict path identifiers.
- Verified D2 source contains no provider client, AI generation, Communication Event, Action Request, BattleField creation, Artifact creation, Opportunity mutation, migration, or schema operation.
- Verified generic writer and its active callers truthfully preserve governed content.
- Verified the Planning DTO has not acquired the BattleField-only Lead Entry field.
- Verified `git diff --check` has no whitespace errors.

## Known Risks

- P3 is a legacy current Lead-scoped authority without an independent reviewed-version lifecycle. D2 therefore requires usable persisted P3 but cannot prove a separate human-review state that the schema does not represent.
- Existing Lead Entry identity is Lead plus Company, while source provenance is Opportunity-specific. A later adoption for another Opportunity intentionally advances the same parent; exact BattleField reads consequently expose only a matching current source and never fall back to history.
- Content Quality remains `not_checked` until a separately explicit workflow runs the existing authoritative quality process.
- Historical pre-existing SQLite foreign-key debt remains governed by the BI corrective/audit reports and was neither touched nor reassessed against the authoritative database in this phase.

## Deferred Work

- AI-assisted Lead Entry drafting under explicit user request.
- Explicit Content Quality workflow for governed Lead Entry Versions.
- Governed Outreach design/adoption/generation and its Proposal/Lead Entry provenance.
- Decision Presentation and Transformation UI.
- Timeline, Action Request, and channel delivery integration.
- Any schema evolution, authoritative-data work, or external integration.

## Next Recommended Phase

Begin a fresh bounded architecture and source review for governed Outreach boundaries. It must consume the explicit governed Proposal and Lead Entry authorities, preserve immutable Versioning and Content Quality, and keep generation, adoption, and sending as separate explicitly confirmed actions. Do not begin with a schema migration or implicit AI execution.

## Final Statement

Phase 51G-D2 is complete and **PASS**. It implements governed Lead Entry InoFit adoption foundation only. No authoritative SQLite, migration, frontend, provider, external service, Stage, Timeline, or send behavior changed. No commit or push was performed.
