# Phase 51G-B — Digital Transformation Persistence & Typed Contracts Report

- **Phase:** 51G-B
- **Date:** 2026-08-08
- **Status:** PASS
- **Branch:** `feat/phase51gb-digital-transformation-data-foundation`
- **Base commit:** `b246609 feat: converge BattleField into chat-first workspace`

## Objective

Turn the approved Phase 51G-A Direct Customer architecture into an implementation-ready, repository-grounded persistence, authority, versioning, compatibility, typed API, command-safety, migration, and validation contract without implementing runtime behavior.

This was a documentation- and contract-only phase. No schema, registered migration, runtime route, AI generation, UI, Outreach behavior, or external integration changed.

## Scope

The phase resolved:

- reviewed Opportunity-scoped Commercial Strategy authority and history;
- legacy relationship compatibility without automatic adoption;
- governed Capability Library, stable Industry taxonomy, reviewed Company classification, and versioned Industry Playbooks;
- Company Transformation Map, Initiative, Claim, Evidence, and promotion provenance;
- additive future InoFit versioning and Proposal/Outreach provenance;
- typed read and mutation contracts;
- proportional confirmation, compare-and-set, idempotency, and error semantics;
- a non-executable guarded additive Migration Plan and disposable acceptance fixtures.

AI generation, automatic classification, Map/Proposal/Outreach generation, runtime UI, live migration, schema change, historical backfill, bulk regeneration, and external-service changes remained out of scope.

## Mandatory Documentation and Reports Inspected

The required documents were read in order:

1. `AGENTS.md`
2. `docs/PROJECT_INSTRUCTIONS.md`
3. `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
4. `docs/INOLEAD_PRODUCT_VISION_V2.md`
5. `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`
6. `docs/INOLEAD_UI_UX_SYSTEM_V2.md`
7. `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`
8. `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md`
9. `docs/quality/CURRENT_PROJECT_STATUS.md`
10. `docs/quality/QUALITY_REPORTS_INDEX.md`
11. `docs/quality/51ga_digital_transformation_offer_architecture_report.md`
12. `docs/quality/51gui_chat_first_battlefield_workspace_navigation_convergence_report.md`

## Current Source Inspected

Source-only inspection covered:

- migration registration and schema conventions in `backend/src/db.ts`, `backend/src/db/index.ts`, and `backend/src/db/migrate.ts`;
- every current migration under `backend/src/db/`, including account/company, Communication Events, Content Quality, Meetings, Sales Artifacts, Intelligence Audit, notifications, BattleFields foundation, and BattleFields command safety;
- Company, B3, source Evidence, InoFit, Opportunity, Sales Artifact, Artifact Versioning, Communication Event, Content Quality, and BattleField repositories/stores;
- Company, Communication, Content Quality, and BattleField schemas/routes;
- Company/B3/InoFit routing, account automation, Opportunity creation/reuse, Artifact versioning, Content Quality, BattleField actor/commands/mapping, workspace/read models, and Timeline services.

No runtime or authoritative SQLite database was opened.

## Source Schema Findings

- `opportunities` remains Opportunity identity and commercial-record authority; `opportunity_leads` remains Lead linkage authority.
- BattleField identity remains exactly `Lead + Company + existing Opportunity` and is protected by current constraints.
- `companies.industry` is mutable free text and cannot be reviewed Industry authority.
- `b3_profiles` is a mutable current Company record.
- `inofit_offers` is current scope authority for Company, Lead Entry, and Opportunity, but current upsert behavior overwrites offer/confidence and lacks immutable history.
- `source_evidence` has stable IDs, but current scope deletion may cascade; durable historical meaning therefore needs bounded snapshots alongside nullable references.
- `sales_artifacts`, `artifact_versions`, and `artifact_exports` already own Proposal identity, versions, and exports.
- `communication_events` already owns Timeline and Outreach history.
- `content_quality_checks` already owns non-Boolean quality history.
- current relationship information is distributed across compatibility signals and snapshots; no structured reviewed Commercial Strategy authority exists.
- current automation may create/reuse Opportunities through legacy score behavior; that behavior is not adopted for Transformation Initiative promotion.
- BattleField command safety already provides trusted local actors, confirmation, compare-and-set, idempotency, immutable attempts, and audit semantics suitable for extension.
- normal runtime Opportunity deletion/archive behavior is not broadened; BattleField references continue to protect referenced Opportunities.

## Architecture Decisions

All 14 required architecture decisions are locked in `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md` with decision, reason, rejected alternatives, compatibility, migration, and future API/UI impact.

### Authority Matrix

| Concern | Authority |
| --- | --- |
| Company | existing `companies` |
| Opportunity | existing `opportunities` |
| Lead-to-Opportunity | existing `opportunity_leads` |
| Commercial Strategy | future versioned Opportunity extension and one reviewed current pointer |
| legacy Company industry text | existing `companies.industry`, unchanged |
| reviewed Company Industry | future classification versions/current pointer |
| Capability knowledge | future versioned Capability Library |
| Industry knowledge | stable taxonomy and versioned Playbooks |
| Company planning | future versioned Company Transformation Map |
| Company/Opportunity/Lead Entry offer selection | existing `inofit_offers`, with future additive immutable versions/provenance |
| Proposal | existing Sales Artifact/version/export authorities plus version provenance |
| Outreach/Timeline | existing `communication_events` plus event provenance |
| Content Quality | existing `content_quality_checks` |
| Decision Presentation | typed read projection; no new authority table approved in this phase |

No `transformation_opportunities`, `digital_transformation_proposals`, `digital_outreach`, `transformation_timeline`, `transformation_content_quality`, or `transformation_companies` authority is approved.

## Commercial Strategy and Compatibility Adapter

Option B is selected: immutable `opportunity_commercial_strategy_versions` plus one `opportunity_commercial_strategies` current reviewed pointer per adopted Opportunity. The five persisted values are:

```text
unknown
direct_customer
partner_reseller
investor
strategic_relationship
```

`legacy_general_offer` is presentation-only compatibility state. Absence of an authority row means not reviewed; explicitly reviewed `unknown` is valid.

Compatibility presentation separates `currentAuthority`, `compatibilitySignals`, and `suggestedStrategy`. `CUSTOMER`, `SALES_PARTNER`, `INVESTOR`, and `STRATEGIC_ADVISOR` may suggest the corresponding target values, but conflict produces no suggestion and no signal auto-persists authority. Strategy review is a reversible one-click local command. Every accepted change appends an immutable version and atomically moves the CAS-protected pointer.

## Capability, Industry, and Playbook Decisions

- Capability Library versions use `draft`, `active`, `deprecated`, and `archived`; content becomes immutable when published.
- one global active Capability version is enforced in SQLite by a partial expression unique index.
- stable identity/status/filter fields are relational; bounded descriptive arrays use `*_json TEXT`.
- the later migration seeds exactly the 12 approved stable Capability keys as version 1 in `draft`, with zero active Capability versions.
- `industry_taxonomy` owns stable keys and labels. No Industry rows or example Playbooks are seeded.
- `companies.industry` remains untouched compatibility text.
- reviewed Company classifications use immutable versions, a CAS-protected current reviewed pointer, `proposed|reviewed|rejected`, and nullable Industry for reviewed unknown.
- Playbooks are immutable published versions, one active per Industry, and reference exact Capability definitions through a relational join under one exact Capability Library version.

## Map, Initiative, Claim, and Evidence Decisions

- one Company-scoped Map aggregate has immutable versions and a CAS-protected current reviewed pointer;
- every manual edit, AI regeneration, or rollback creates a new draft version;
- review makes the exact draft immutable and supersedes the previous current reviewed version atomically;
- Initiatives belong to one exact Map Version and retain explainable `high|medium|low|unprioritized` priority plus rationale, never an opaque score;
- Claims store `fact|evidence_based_inference|hypothesis|unknown` explicitly;
- Evidence links reuse existing `source_evidence` IDs and preserve only bounded cited snapshots needed when a current Evidence record later disappears;
- no general parallel Evidence store or knowledge graph is introduced.

## Initiative Promotion Contract

Promotion uses immutable `transformation_initiative_opportunity_links` provenance and strong confirmation. It requires a reviewed Map, exact Initiative, valid same-Company existing Opportunity or explicitly reviewed creation of a normal existing Opportunity row, reviewed appropriate Strategy, actor/reason, CAS preconditions, and idempotency. Optional Lead linkage uses `opportunity_leads`. No BattleField is created automatically; normal exact identity rules apply later.

## InoFit, Artifact, Outreach, and Decision Presentation Integration

- future `inofit_offer_versions` append immutable versions while the existing `inofit_offers` parent remains current authority/compatibility materialization through an additive nullable current pointer;
- legacy null-pointer InoFit records remain readable and are not fabricated into history;
- Company InoFit may reference Map/Capability/Playbook; Opportunity InoFit additionally references the exact Opportunity/Initiative/Strategy; Lead Entry InoFit references exact entry context but cannot change Company need or Initiatives;
- Proposal provenance is one-to-one with an exact existing Artifact Version plus relational Initiative references; no Proposal table is added;
- Outreach provenance is one-to-one with an existing Communication Event and requires one Proposal Version, one selected Initiative, and one non-empty thesis snapshot;
- Decision Presentation is initially a typed projection of exact sources. Any later justified cache must preserve exact source-version references and cannot become authority.

## Proposed Tables and Additive Fields

The conceptual model specifies:

1. `opportunity_commercial_strategy_versions`
2. `opportunity_commercial_strategies`
3. `capability_library_versions`
4. `capability_definitions`
5. `industry_taxonomy`
6. `company_industry_classification_versions`
7. `company_industry_classifications`
8. `industry_playbook_versions`
9. `industry_playbook_capabilities`
10. `company_transformation_maps`
11. `company_transformation_map_versions`
12. `transformation_initiatives`
13. `transformation_initiative_capabilities`
14. `transformation_claims`
15. `transformation_claim_evidence`
16. `transformation_initiative_opportunity_links`
17. `inofit_offer_versions`
18. nullable current-version/CAS fields on existing `inofit_offers`
19. `artifact_version_transformation_provenance`
20. `artifact_version_transformation_initiatives`
21. `communication_event_transformation_provenance`

Identity, authority, scope, version, status, current pointer, and frequent provenance references use first-class fields/relations. Only bounded descriptive material uses `*_json TEXT`.

## Typed Read API Contracts

The future read contract defines:

- Capability active/version routes;
- Industry list and Industry Playbook routes;
- Company Industry Classification and Map/version routes;
- Opportunity Commercial Strategy and Transformation planning-context routes;
- BattleField Transformation-context projection.

All responses are backend-projected typed presentation models. They do not expose persistence JSON, arbitrary metadata, actor JSON, provider payloads, prompts, or secrets.

## Mutation, Confirmation, CAS, and Idempotency

Typed future commands cover Strategy review, Company Industry review, Capability/Playbook publish/deprecate, Map review/archive, and Initiative promotion.

- Strategy, Industry, and reversible Map current-pointer review use one-click confirmation.
- Initiative promotion and governed knowledge publication/deprecation/archive use strong confirmation.
- BattleField-scoped proposals may use current `action_requests`; Company/global governance never creates a fake BattleField and reuses the same actor/confirmation/CAS/idempotency/audit infrastructure semantics.
- expected state covers current IDs, row versions, draft statuses, active IDs, exact immutable references, Company/status consistency, and absence of conflicting promotion.
- stale expected state returns `409 STALE_TRANSFORMATION_STATE`.
- same idempotency key and canonical payload replays the recorded result; another payload returns `409 IDEMPOTENCY_CONFLICT`.

The error contract also locks the required 404/409/422 codes for missing knowledge, review prerequisites, invalid Map/Initiative state, duplicate promotion, and Opportunity Company mismatch.

## Proposed Migration Plan

- **Proposed ID:** `2026-08-08-digital-transformation-data-foundation-v1`
- **Status:** non-executable contract only; not created, registered, or run.
- **Ordering:** after current BattleField command-safety and notification migrations, subject to fresh registry inspection in 51G-BI.
- **Execution order:** knowledge/taxonomy; Strategy/classification; Maps/Initiatives/Claims/Evidence; promotion/InoFit versions; Artifact/Event provenance; nullable current-pointer fields; indexes/seed; invariants/foreign keys; one migration record after transaction success.
- **Idempotency:** guarded creation, deterministic seed, second execution no-op, stable counts.
- **Foreign keys:** historical authority/provenance uses `RESTRICT`; optional mutable support references may use `SET NULL` only with bounded snapshots; no new authority relationship uses `CASCADE`.
- **Rollback philosophy:** additive retention and feature disablement, never destructive down migration.

## No-Backfill and Compatibility Policy

No Opportunity gets a Strategy row from CUSTOMER text, Lead fields, title, InoFit prose, metadata, or AI. No Company is classified from `companies.industry`. No Playbook is selected, Map generated, Initiative promoted, InoFit history fabricated, Proposal/Outreach changed, or BattleField created by migration. All existing records remain readable and adoption is explicit and review-first.

## Future Validation Plan

Phase 51G-BI must use disposable fresh/current-schema fixtures and verify first and second execution, one migration record, exact non-active Capability seed, zero Industry/Playbook seeds, unchanged legacy counts/digests, unchanged Opportunities/BattleFields/Stage/industry/InoFit/Artifacts/Events/Content Quality, zero automatic adoption, referential rejection, immutability, CAS/idempotency, deprecated historical reads, and promotion without BattleField creation.

Only after disposable tests pass may a separate safe real-legacy-copy phase use a read-only source, SQLite online backup outside the repository, migration twice on the copy, pre/post integrity/digests/foreign-key baseline/source fingerprints, and cleanup. Phase 51G-B did not perform that validation or open a database.

## Files Created

- `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md`
- `docs/quality/51gb_digital_transformation_persistence_typed_contracts_report.md`

## Files Changed

- `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md`
- `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- all `backend/` runtime source;
- all `frontend/` runtime source, including `frontend/src/pages/legacy-pages.tsx`;
- all migration files and migration registration;
- all tests/fixtures, package files, provider configuration, prompts, integrations, runtime data, and archives;
- `docs/INOLEAD_UI_UX_SYSTEM_V2.md`, because the contract requires no UI change.

## Mandatory Command Results

All commands were run fresh on 2026-08-08 after the documentation contract was prepared:

| Command | Exact result |
| --- | --- |
| `npm run lint:structure` | PASS — exit 0; `Structure lint passed.` |
| `npm run typecheck` | PASS — exit 0; Backend TypeScript `--noEmit` succeeded; Frontend TypeScript/Vite build succeeded with 1,720 modules transformed. |
| `npm run check` | PASS — exit 0; Backend TypeScript `--noEmit` succeeded; Frontend TypeScript/Vite build succeeded with 1,720 modules transformed. |
| `npm run build` | PASS — exit 0; Backend TypeScript build succeeded; Frontend TypeScript/Vite build succeeded with 1,720 modules transformed. |
| `git diff --check` | PASS — exit 0; no output. |

No result was reused from an earlier phase.

## Manual Safety Verification

- no Backend or Frontend runtime file changed;
- no migration file was created, registered, or executed;
- no SQLite file was opened and no authoritative database was touched;
- no AI/provider call occurred;
- no Opportunity, Strategy, Company industry, InoFit, Artifact, Outreach, Communication Event, Stage, BattleField, or external service changed;
- no Map or other generated content was created;
- `frontend/src/pages/legacy-pages.tsx` is unchanged;
- `.env` and `.env.local` were not inspected;
- `WebAdress` is unchanged;
- no commit, push, archive, runtime file, or source package was created.

## Risks

- the implementation introduces many integrity relationships and must prove SQLite composite foreign-key and partial-index behavior in fixtures before registration;
- current Evidence can disappear through existing cascading scope deletion, so bounded snapshots and nullable Evidence references require careful tests;
- adding version pointers to current mutable InoFit writes requires one transaction and must avoid temporary dual truth;
- current legacy Opportunity automation remains separate and must not leak score-driven creation into Initiative promotion;
- global governance commands need existing command-safety semantics without inventing fake BattleFields or a parallel confirmation/idempotency framework;
- the proposed migration ID/order must be revalidated against the then-current registry.

## Deferred Work

- migration/repository/domain/API implementation and contract tests;
- disposable migration fixture implementation and later real-copy validation;
- Capability/Playbook governance authoring and publication UI;
- explicit AI-assisted classification/Map/Initiative/InoFit generation;
- Proposal/Outreach composer integration;
- BattleField Decision Presentation and review UI;
- provider routing for later explicit generation.

## Recommended Next Phase

**Phase 51G-BI — Digital Transformation Data Foundation Implementation & Disposable Migration Validation.**

It should implement only this approved additive contract, re-inspect the migration registry, validate first/second execution and invariants on disposable fixtures, and avoid AI generation, UI changes, Outreach changes, and authoritative database access. Phase 51G-C Transformation Intelligence should begin only after 51G-BI passes.

## Final Status

**PASS.** Phase 51G-B resolves the required authority, persistence, versioning, compatibility, typed API, command safety, migration, and validation decisions with no unresolved dual authority. It remains documentation-only; no runtime behavior or data changed.
