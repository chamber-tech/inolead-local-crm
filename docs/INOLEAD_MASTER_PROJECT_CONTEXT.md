# InoLead Master Project Context

## Phase 51G-D2 — Governed Lead Entry InoFit Adoption Foundation

Phase 51G-D2 adds exactly one backend command route, `POST /api/digital-transformation/opportunities/:opportunityId/leads/:leadId/entry-inofit/adopt`, for explicit one-click adoption of human-reviewed Lead Entry InoFit content. It introduces no schema or migration. Existing Company-and-Lead-scoped `inofit_offers` rows with `scope_type = 'lead_entry'` remain current authority and compatibility materialization, while existing `inofit_offer_versions` remains immutable Version history.

The command requires the exact Opportunity, Lead, Company, and `opportunity_leads` relation; the current reviewed `direct_customer` Opportunity Strategy with exact CAS; the exact current governed Opportunity InoFit and its complete Map, selected Initiative, Strategy, Library, Playbook, pointer/CAS, materialization, and provenance chain; exactly one usable current governed Proposal for that source InoFit with exact Artifact/Version materialization, included selected Initiative, and bounded human-reviewed thesis; and usable persisted P3 material for the exact Lead. `leads.primary_company_id` is neither required nor mutated.

Adoption creates a missing exact parent transactionally, adopts a legacy unversioned parent as Version 1 without fabricating history, or appends N+1 to a valid governed parent. A previous Lead Entry Version may validly originate from another Opportunity for the same Lead and Company; its historical source is validated against its own exact governed chain. The new Version records backend-owned bounded provenance for Opportunity InoFit, Proposal, thesis, relational authority, and a deterministic P3 fingerprint. Only explicit request content is adopted; no AI, provider, automatic draft, Content Quality execution, Timeline event, Stage/status change, send, export, or external mutation occurs.

Transaction-first `battlefield_command_audit` provides replay and idempotency before current-state validation. Pointer and row-version CAS, Version append, parent materialization, and audit are atomic. The generic Lead Entry writer refuses to overwrite a parent with any governed history, including corrupt null-pointer history. Existing Lead update and automation paths preserve compatibility while truthfully reporting that governed content requires explicit adoption.

BattleField Transformation context now exposes the exact current Lead Entry Version only when its source Opportunity matches the exact BattleField Opportunity and its full authority chain validates. A legitimate absence or a current Version sourced from another Opportunity returns no Lead Entry projection; exact-current corruption fails safely. Transformation Planning contracts remain unchanged. D2 QA uses only disposable databases and changes no authoritative SQLite data.

The final bounded D2 corrective pass locks runtime read authority to exact Lead plus Company wherever an exact Company context exists. BattleField lifecycle, Sales Artifact, Meeting Lifecycle, Meeting Prep, and primary-Company Lead projections no longer choose a Lead-only first/latest Lead Entry. They require the exact active Company-scoped authority; missing exact authority returns null without falling back to another Company, a null-Company legacy row, primary-Company inference for a Company-less Meeting, free text, or recency. Lead Audit was already exact and remains unchanged. A disposable cross-Company fixture proves no Company B leakage into Company A BattleField lifecycle or Transformation context, and expanded historical relational-corruption fixtures prove zero repair.

## Phase 51G-D1 — Governed Transformation Proposal Artifact & Provenance Foundation

Phase 51G-D1 implements exactly one backend command, `POST /api/digital-transformation/opportunities/:opportunityId/proposals/adopt`, for explicit one-click adoption of human-reviewed Transformation Proposal content. It reuses `sales_artifacts` as Proposal identity, `artifact_versions` as immutable content history, `artifact_version_transformation_provenance` as exact Version-level Transformation provenance, and `artifact_version_transformation_initiatives` as the relational included-Initiative authority. No parallel Proposal, history, Timeline, export, or quality model is introduced.

Adoption requires the exact current governed Opportunity InoFit parent and Version, exact parent materialization and positive CAS, the current reviewed `direct_customer` Strategy with matching expected pointer/row version, and equality between the InoFit Strategy and current Strategy. The source Map is taken only from that InoFit Version and may be `reviewed` or `superseded`; draft and archived Maps are ineligible. Map, Initiative, Capability Library, Playbook, Company, Opportunity, and InoFit relations are validated without switching to newer knowledge or selecting first/latest records.

Create mode creates one normal Proposal Artifact with exact Company scope and an optional fully validated exact BattleField. Existing mode requires one exact approved Proposal Artifact with exact Company scope and preserves all identity relations. A legacy current Version without Transformation provenance remains valid historical compatibility state; D1 appends the first governed Version without rewriting or fabricating provenance for history. An already governed current Version must pass full stored provenance validation before append, including exact equality between parent and current Version `content_json`, `markdown_content`, and `content_format`. Materialization drift is a data-contract violation and is never normalized, overwritten, or repaired by append. Every new Version records the exact previous pointer as its parent, receives one provenance record plus the explicit included-Initiative joins, and CAS-switches the Artifact by exact pointer and status. The parent becomes `draft_ready`, with Content Quality reset to `not_checked` and no automatic check, review, export, send, Timeline event, or Stage change.

Only the selected Opportunity InoFit Initiative is mandatory. Additional explicit candidate Initiatives must belong to the same source Map and carry immutable promotion to the same Opportunity. One exact non-empty, bounded human-reviewed thesis is required; an empty persisted governed thesis is corruption and is not reconstructed from content or title. Historical Opportunity InoFit provenance is validated as exact Opportunity scope, including exact parent Company/Opportunity, exact Map/Strategy/Library/Playbook references, non-null selected Initiative included in Proposal relations, and a null `source_opportunity_inofit_version_id`. A single-current rule prevents more than one current governed Proposal for the same Opportunity and current Opportunity InoFit Version; C1 planning now treats multiple persisted current candidates as a data-contract violation rather than silently returning no Proposal.

`battlefield_command_audit` remains transaction-first idempotency authority. Exact replay returns the original bounded receipt before later Artifact, InoFit, Strategy, or Map state validation; changed canonical input conflicts. The existing generic Artifact Version boundary now blocks manual content edits, outline/draft Version persistence, section regeneration, and rollback whenever an Artifact has any governed Transformation Proposal provenance history. Governed history with a null pointer, an unprovenanced current Version, a cross-Artifact pointer, or mismatched current provenance cannot re-enter generic Versioning and receives zero repair or mutation. The guard remains before expensive or AI work and again inside the persistence transaction. Artifacts with no governed history retain legacy behavior; governed content can advance only through explicit adoption.

D1 adds no schema or migration and did not open or mutate authoritative SQLite during implementation or QA. It adds no frontend, AI/provider execution, Lead Entry InoFit, Outreach, Communication Event, Action Request/attempt, BattleField creation, Opportunity Stage/status mutation, Artifact export, or external action. The next bounded architecture step is governed Lead Entry InoFit adoption; Outreach remains downstream and separately scoped.

## Phase 51G-C4 — Opportunity InoFit Adoption & Version Materialization

Phase 51G-C4 implements exactly one backend command, `POST /api/digital-transformation/opportunities/:opportunityId/inofit/adopt`, for explicit one-click adoption of human-reviewed Opportunity InoFit content from one exact immutable Initiative Promotion. It validates the exact Opportunity, Company, Initiative, reviewed/superseded source Map, current reviewed `direct_customer` Strategy, Capability Library, and Playbook chain without switching to newer knowledge versions.

The existing opportunity-scope `inofit_offers` row remains current authority and compatibility materialization; immutable history is appended only to `inofit_offer_versions`. Adoption creates or reuses one exact parent, appends the next parent-scoped Version, preserves the prior pointer as `parent_version_id`, CAS-switches `current_version_id`, copies exact Version offer/confidence into the parent, and increments `version_row_version` once. A legacy unversioned parent is adopted without fabricating history from legacy text.

The corrective C4 authority-integrity pass makes the parent state invariant explicit: a null `current_version_id` is valid only with `version_row_version = 0`, while a governed non-null pointer requires a positive CAS counter. Before an existing governed parent can append, the exact current Version must pass full parent, Opportunity, Company Map, lifecycle, Initiative, Strategy, Capability Library, Playbook, source-Version, and materialization validation. The immutable Promotion's historical Strategy Version is independently required to belong to the exact Opportunity. Corrupted history is rejected with a data-contract violation; adoption never repairs it by advancing the pointer.

Transaction-first `battlefield_command_audit` replay remains authoritative and works before current-state validation. Backend-owned evidence snapshots use only bounded exact Initiative Claim/Evidence snapshots, and bounded provenance records the Promotion, source/current Strategy, Map, Initiative, Library, Playbook, and command source. C1 planning reads now additionally reject pointer/CAS, parent, materialization, Strategy, Map, Initiative, Library, Playbook, and opportunity-scope provenance drift. Disposable behavioral fixtures cover null-pointer/non-zero-CAS, governed-pointer/zero-CAS, cross-parent, cross-Opportunity, Initiative/Map, Strategy, Library/Playbook, source-Version, and Promotion historical-Strategy corruption, with zero repair or new mutation.

The legacy InoFit repository now has a supplied-database factory. Legacy Opportunity upsert remains compatible for ungoverned parents, but once `current_version_id` is governed it performs no materialization/pointer/CAS overwrite and returns `governedCurrentPreserved`. Account Automation and staged Lead persistence truthfully report `pending_confirmation` instead of claiming a saved refresh.

C4 adds no schema, migration, authoritative SQLite mutation during QA, frontend, AI/provider call, Action Request, Timeline event, BattleField, Stage/status mutation, Proposal, Outreach, or external action. Phase 51G-C remains incomplete; the next phase must be selected after fresh architecture/source review.

## Phase 51G-C3 — Explicit Initiative Promotion & Governed Adoption Foundation

Phase 51G-C3 implements exactly one backend mutation route: `POST /api/digital-transformation/initiatives/:initiativeId/promote`. The command requires strong explicit confirmation and promotes one exact candidate Initiative from the Company's exact current reviewed Transformation Map either to one explicitly identified same-Company existing Opportunity or to one explicitly confirmed new normal Opportunity. It never chooses by title, first/latest row, free text, score, or AI.

Existing-Opportunity promotion requires an exact current reviewed `direct_customer` Commercial Strategy and changes no Opportunity field. Create mode atomically creates one Opportunity with `stage = discovery` and `status = open`, one reviewed Strategy Version 1 with source `explicit_promotion_creation`, and its current Strategy authority at row version 1; this deterministic consequence is authorized by an explicit `strategy.value = direct_customer` payload under the same strong confirmation. An optional exact Lead link uses `opportunity_leads`, never changes `leads.primary_company_id`, and never silently rewrites an existing relation.

Immutable business provenance is recorded in existing `transformation_initiative_opportunity_links`; `initiative_id` remains the one-Initiative/one-promotion constraint, and `battlefield_command_audit` remains command idempotency authority. Audit lookup is the first authoritative operation inside the supplied-database transaction, so an exact retry replays the recorded receipt even after later state changes. Opportunity/Strategy/Lead-link creation, promotion provenance, and audit commit or roll back together.

C3 adds no schema, migration, authoritative SQLite mutation during QA, frontend, provider/AI execution, BattleField, Action Request, Timeline event, InoFit Version, external action, or existing Opportunity Stage/status/title mutation. Phase 51G-C remains incomplete. Opportunity InoFit adoption/materialization is deferred to Phase 51G-C4.

## Phase 51G-C2 — Governed Transformation Review & Publication Commands

Phase 51G-C2 implements the backend-only, explicitly confirmed governance command runtime over the existing Digital Transformation persistence. Exactly eight POST routes review immutable Opportunity Commercial Strategy and Company Industry Classification versions, publish/deprecate governed Capability Library and Industry Playbook versions, review Company Transformation Maps through deterministic Content Quality, and archive exact draft or superseded Map Versions.

Every command uses a strict Zod envelope, the existing typed BattleField actor contract, exact one-click or strong confirmation, expected-state CAS, stable canonical idempotency, and `battlefield_command_audit`. Local domain mutation and final audit share one supplied-database SQLite transaction. Replay returns the recorded deterministic receipt; key reuse for a different canonical command returns `IDEMPOTENCY_CONFLICT`. Company/global governance creates no fake BattleField, Action Request, attempt, or Timeline event.

The final C2 corrective pass makes the Audit lookup the first authoritative operation inside every command transaction. Matching retries replay before any current-state validation even after authority or lifecycle advances; blocked Map retries preserve external `MAP_QUALITY_BLOCKED` behavior without another quality check or audit. Capability and Playbook publication perform their exact target, lifecycle, CAS, active replacement, typed persistence, approved-key, Industry, Library, and relational validation inside the same governed transaction before mutation. Map Quality independently blocks broken/cross-Map Claim-to-Initiative relations and every existing Initiative Capability link with a missing or wrong-Map/wrong-Library Initiative or Capability Definition. Invalid governance route identifiers return sanitized `400 INVALID_IDENTIFIER`.

Map review uses existing `content_quality_checks` as the sole quality authority. Exact source references, typed persistence, Initiative title/rationale, Claim types, bounded Evidence snapshots, and exact Map/Capability relationships are deterministic checks. A blocked review atomically records one blocked check and `MAP_REVIEW_BLOCKED` audit while leaving Map lifecycle and pointer unchanged. Passed or warning review records the check, supersedes the exact former reviewed Map, reviews the draft, and CAS-switches the aggregate pointer atomically.

C2 adds no schema or migration and does not mutate the authoritative database during QA. It adds no frontend, AI/provider call, external mutation, Initiative promotion, InoFit adoption, Proposal/Outreach generation, Opportunity Stage change, BattleField lifecycle change, Action Request, or Timeline event. Phase 51G-C remains incomplete; the next bounded phase is 51G-C3 for Explicit Initiative Promotion & Governed Adoption Foundation.

## Phase 51G-C1 — Governed Transformation Intelligence Typed Read Runtime

Phase 51G-C1 implements the first read-only runtime over the approved Digital Transformation persistence authorities. A dedicated supplied-database Store performs deterministic queries; a typed Service validates persistence JSON and assembles camelCase presentation contracts; and a dedicated Router exposes exactly the 12 approved GET endpoints for Capability Library, Industry/Playbooks, Company Classification/Maps, Opportunity Strategy/planning, and exact BattleField Transformation context.

All existing authorities remain unchanged. `companies.industry` is exposed only as legacy free text. Reviewed Classification and Strategy remain exact current-pointer authorities, including valid reviewed-unknown states. Map, InoFit, Proposal, and BattleField reads validate exact Company/Opportunity/Lead scope and never select a first/latest candidate. Malformed required persistence JSON produces a sanitized backend data-contract error; raw JSON, provenance, actor, provider, and internal payloads are not exposed.

The final C1 corrective review locks four additional read semantics. Reviewed Industry identity is always the exact `industry_taxonomy.id`, never the Classification Version ID, and a missing non-null taxonomy reference is corruption rather than invented authority. Arbitrary Initiative `confidence_json` is not part of the public C1 contract; Map confidence alone uses its bounded label/factors DTO. Exact BattleField identity requires existing Lead, Company, and Opportunity records plus Opportunity-to-Company ownership and the explicit `opportunity_leads` relation. A current Opportunity InoFit Version carries its exact immutable Map/Initiative provenance: if the Company later advances to a newer reviewed Map, planning continues to return the referenced reviewed/superseded historical Map rather than switching, guessing, or failing. Cross-Company and cross-Map provenance remains a safe contract violation.

C1 adds no migration, schema or authoritative-data mutation, frontend, AI/provider execution, governance command, Proposal/Outreach generation, Initiative promotion, InoFit materialization, or Decision Presentation. A read-only authoritative smoke confirms Capability version 1 remains draft, no active Capability exists, and Strategy/Industry/Classification/Map runtime authorities remain empty as expected. Phase 51G-C1 is `PASS`; Phase 51G-C is not complete. The next bounded phase is 51G-C2 for explicitly confirmed governance review and publication commands.

## Phase 51G-BI-R2 — Authoritative Correction and Startup Registration

Phase 51G-BI-R2 is complete with `PASS_WITH_PREEXISTING_FK_DEBT`. The human operator explicitly ran the guarded authoritative command for corrective migration `2026-08-13-digital-transformation-data-foundation-corrective-v1`. Its immediate rehearsal and post-apply audit passed; the authoritative execution reported one mutation, original/corrective markers 1/1, unchanged authority and Capability non-semantic digests, exactly 36 approved semantic-array deltas, 12/12 exact semantic matches, zero new debt, and `ok` integrity. The SQLite online recovery backup was created outside the repository and removed after complete verification.

Step 2 independently audited the corrected authoritative state twice in strict read-only mode and obtained `PASS_WITH_PREEXISTING_FK_DEBT` both times. A repeated apply invocation used `ALREADY_APPLIED`, reported `applied: false`, and performed zero authoritative mutation. All 20 BI tables, corrective-trigger enforcement for the old-applied schema, review-first Strategy protections, zero runtime BI rows, and legacy-compatible InoFit null/zero state are verified. Native foreign keys remain the authority for fresh schemas; exact corrective triggers provide compatibility enforcement for the old-applied authoritative schema.

The corrective migration is now registered exactly once immediately after original migration `2026-08-08-digital-transformation-data-foundation-v1`. Normal startup is approved, and Phase 51G-C is unblocked but not implemented. The 15 historical FK violations—five each in `b3_analysis`, `inofit_offers_legacy`, and `p3_analysis`—remain separate known debt; BI-related and newly introduced debt are zero. BI-PA's original pre-remediation `FAIL` remains historical evidence, while R2 supersedes its operational block. The pre-original-application preservation proof remains unavailable because the original marker existed before BI-V began.

The durable migration rule is explicit: never edit an already-issued migration to repair databases where it has been applied. Use a new guarded, additive, idempotent migration ID with independent validation and compatibility proof.

## Phase 51G-BI-R1 — Corrective Remediation and Real-Copy Validation

Phase 51G-BI-R1 implements corrective migration `2026-08-13-digital-transformation-data-foundation-corrective-v1` without registering it in normal startup and without applying it to the authoritative database. The issued original migration `2026-08-08-digital-transformation-data-foundation-v1` is frozen and unchanged. The corrective path is guarded, additive, transactional, idempotent, no-delete, and no-table-rebuild; it repairs only the three approved semantic arrays of the exact 12 migration-owned draft Capability definitions and adds deterministic compatibility triggers for the cross-version and review-first invariants missing from the old-applied schema.

Disposable old-applied and fresh-corrected fixtures pass, including divergent-semantic refusal, runtime-data refusal, exact relation guards, reviewed-Strategy metadata, reviewed current-authority enforcement, rollback, and two-run stability. The explicitly approved authoritative SQLite source was opened read-only and copied with SQLite online backup to a temporary location outside the repository. Both corrective runs and both updated post-application audits on that copy returned `PASS_WITH_PREEXISTING_FK_DEBT`. All current authority digests and Capability non-semantic fields remained unchanged; exactly 36 approved semantic-field deltas occurred; InoFit pointers and CAS stayed legacy-compatible; prohibited backfill remained zero; integrity stayed `ok`; and the historical FK baseline stayed 15/15/15 with no introduced debt. The copy was removed. Source main hash, size, and timestamp and WAL remained unchanged; an existing SHM coordination sidecar changed under the previously approved narrow policy.

R1 status is **PASS — READY_FOR_AUTHORITATIVE_APPLY**, but the authoritative database itself remains in the BI-PA FAIL state because R1 made zero authoritative mutations. Normal application startup and Phase 51G-C remain blocked. Only a separately approved Phase 51G-BI-R2 may register/apply the corrective migration to the authoritative database and repeat the post-application audit. Detailed evidence is in `docs/quality/51gbir1_digital_transformation_corrective_remediation_real_copy_validation_report.md`.

## Phase 51G-BI-PA — Post-Application Read-Only Integrity Audit

Phase 51G-BI-PA adds a backend-only, sanitized, strictly read-only auditor for the explicitly approved authoritative SQLite database. The audit opens only the supplied file with `fileMustExist`, read-only mode, `query_only`, and foreign-key enforcement; it neither imports the runtime database nor starts the application or invokes a migration. Phase 51G-BI-V remains precondition-blocked because the authoritative database already contained marker `2026-08-08-digital-transformation-data-foundation-v1` before that validation began.

The real audit result is **FAIL**, despite the marker being present exactly once, all 20 BI tables and both InoFit compatibility columns being present, prohibited backfill counts being zero, legacy-compatible InoFit pointers being intact, authority sanity aggregates being clean, SQLite integrity being `ok`, and no BI-related foreign-key debt being found. The already-applied schema lacks the corrected composite Strategy Version–Opportunity, Map Version–Capability Library, and same-Company promotion relations. Its 12 deterministic Capability definitions contain structurally valid JSON arrays, but all three semantic arrays are empty for every definition. The current 15 foreign-key violations remain confined to the known historical tables `b3_analysis`, `inofit_offers_legacy`, and `p3_analysis`, five per table.

The pre-application preservation proof is unavailable because the authoritative database already carried the BI migration marker before Phase 51G-BI-V began.

This phase performs no schema or data repair and does not approve normal application startup against the audited database. A separately scoped guarded, additive corrective remediation phase must reconcile the already-applied pre-corrective schema and seed, preserve existing records, and then repeat this read-only audit before Phase 51G-C can begin. Detailed evidence is recorded in `docs/quality/51gbipa_digital_transformation_post_application_read_only_audit_report.md`.

## Phase 51G-BI — Digital Transformation Data Foundation

Phase 51G-BI implements migration `2026-08-08-digital-transformation-data-foundation-v1` after the current notification-state migration. The migration is guarded, additive, transactional, idempotent, second-run safe, and no-backfill. It creates the approved versioned Commercial Strategy, Capability Library, Industry Classification/Playbook, Company Transformation Map, Initiative/Claim/Evidence, promotion, InoFit Version, Artifact Version provenance, and Communication Event provenance structures. Existing `companies`, `opportunities`, `opportunity_leads`, `inofit_offers`, Artifact tables, `communication_events`, `source_evidence`, `content_quality_checks`, and BattleFields remain authoritative.

The deterministic seed creates only Capability Library version 1 in `draft` with the 12 approved stable keys. It creates zero active Capability versions, Industries, Playbooks, Strategies, Company classifications, Maps, Initiatives, promotion links, InoFit versions, or Artifact/Event provenance. Existing InoFit rows remain readable with a null current-version pointer; no history is fabricated. Disposable in-memory validation proves first/second execution, one migration marker, unchanged legacy field fingerprints, clean foreign keys, DB-enforced active-version and one-to-one provenance constraints, reviewed-unknown classification, bounded Evidence snapshot survival, and transaction rollback on failure. No authoritative runtime SQLite database was opened for validation.

This phase adds persistence capability only. It adds no Digital Transformation route, UI, AI generation, Decision Presentation authority, provider change, external integration, historical adoption, or runtime write service. Detailed evidence is recorded in `docs/quality/51gbi_digital_transformation_additive_migration_implementation_report.md`.

## Phase 51H-C2 — Canonical New BattleField Intake

Phase 51H-C2 implements the New BattleField expanded overlay and BattleField Composer `+` adapters. Shell and Directory launch the shared canonical flow; the Composer launcher exposes New BattleField, one PDF, multiple PDFs, Existing Lead, Manual Person, and Intake drafts. The preserved `automation` page remains active as a compatibility surface and is not redirected or deleted.

The final local command validates the exact persisted `Lead + Company + Opportunity` identity, uses `opportunity_id` rather than title matching, creates any explicitly reviewed manual records and missing Lead–Opportunity link inside one SQLite transaction, and uses the existing unique BattleField-command audit key for durable replay protection. The exact existing Triple is reused. A different Opportunity produces a different BattleField. Existing Lead `primary_company_id` is not changed merely because another Company is selected for this engagement.

PDF selection and duplicate checking do not run AI. Single-PDF research requires explicit Analyze; batch processing retains explicit start and item-level apply. Draft snapshots reuse `automation_runs` without persisting browser File objects. No schema/migration, implicit AI, Stage synchronization, Content Quality change, external execution, provider call, route deletion, or Digital Transformation runtime is introduced. Runtime truth and detailed validation are recorded in `docs/quality/51hc2_new_battlefield_intake_overlay_composer_adapters_report.md`.

Last updated: 2026-08-12

This is the authoritative handoff document for the current local InoLead codebase. A new AI/Codex/developer should start here, then inspect the latest source and the latest `docs/quality/*.md` report before making changes. This document is based on the current repository source and the existing quality reports, not on memory or earlier continuation prompts.

## Architecture v2 Supersession Notice

Phase 51H-C1 implements the shared Person and Company Entity Context architecture as a typed, bounded, read-only projection. Person authority remains `leads`; Company authority remains `companies`; Person-to-Company identity uses only explicit `leads.primary_company_id`; and Company `industry` remains labeled legacy CRM free text. Communication summaries originate only from exact persisted BattleFields and `communication_events`; Opportunities, BattleFields, Artifacts, evidence, P3, B3, InoFit, and data-quality context retain their existing authorities. No parallel Timeline, Artifact, quality, or entity authority is introduced.

The same Entity Context container now renders as a large right Drawer, expanded workspace overlay, mobile full-screen surface, and the direct `profile` / `companyProfile` compatibility page. Person-to-Company and Company-to-Person traversal stays within one bounded context stack. Opening and closing Context from Directory or an exact BattleField preserves the underlying selection, safe local composer draft, and focus origin; engagement actions open only exact stored BattleField IDs. The former profile source files are preserved for compatibility history but are no longer the rendered canonical bodies. C1 adds no schema, migration, SQLite write, AI/provider execution, Stage transition, Timeline write, external action, route deletion, or Intake change. New BattleField/Intake convergence remains Phase 51H-C2 work.

Phase 51H-B3 implements the canonical Unified Directory presentation behind the existing `leads` page-state key. A dedicated `GET /api/directory` read contract returns one bounded, deterministic People + Companies union while `leads` and `companies` remain separate persistence authorities. The preserved `companies` compatibility key opens the same Directory in Companies mode; `profile`, `companyProfile`, exact BattleField workspace, Review Center, and reviewed Intake/Automation destinations remain their existing routes.

Person-to-Company identity in Directory comes only from explicit `leads.primary_company_id`; legacy `leads.company` text is never used as a relationship fallback. Company `industry` remains legacy CRM free text and is not presented as reviewed classification. P3, Company B3, and Company InoFit are exposed only as structured availability states. Related BattleFields use exact persisted IDs, with bounded detail and truthful total/active counts; no first/latest selection or entity-only inference is introduced. Directory quality uses exact Review Center records and reports unavailable optional sources rather than guessing.

Directory is read-only. Loading, search, filtering, pagination, mode changes, profile navigation, and inspection run no AI, provider workflow, enrichment, mutation, Stage transition, Opportunity update, Timeline write, external action, or automatic draft generation. The former All Leads and Companies implementations remain preserved source/compatibility history but are no longer rendered as the canonical Directory body. Phase 51H-B3 changes no schema, migration, SQLite authority, provider routing, Content Quality authority, or `communication_events` Timeline authority.

Phase 51H-B2 replaces the compatibility Dashboard body behind the existing `dashboard` page-state key with the canonical Today action surface. `GET /api/today` now projects bounded, deterministic, read-only Needs Attention, Upcoming, and Review sections from current BattleFields, `communication_events`, Meetings, existing Artifact and Content Quality authorities, Action Requests, Mapping Issues, and audit findings. Engagement items carry an exact persisted BattleField ID; Mapping and data-quality items without one route to Review Center with their exact review reference. Optional event, meeting, Artifact, and Action Request focus is source-backed. No first/latest or entity-only BattleField inference is allowed.

Today owns no task or queue state, uses no AI, performs no mutation, and does not synchronize `opportunities.stage`. The deterministic hero is the first ordered Today item. The legacy Dashboard source and compatibility route remain present, but its reporting body is no longer rendered as canonical Today. Stalled BattleFields remain deferred because no approved deterministic inactivity contract currently exists. Phase 51H-B3 now supplies the canonical Directory presentation.

Phase 51H-B1 implements the first bounded Product IA v3 runtime slice: Warm Minimal Glass foundation tokens, opaque-by-default widget roles, controlled-glass fallbacks, keyboard-contained overlays, a BattleField-History-first shell, and deterministic global-search adapters for BattleFields, People, Companies, and existing Opportunities. BattleField results open only an exact persisted BattleField ID. Opportunity results open an exact BattleField only when precisely one mapping exists; otherwise they route to Review Center without first/latest inference. The `dashboard`, `leads`, and `battlefields` page-state keys now carry the canonical shell labels Today, Directory, and Review Center, while all compatibility routes and pages remain rendered. The current Dashboard and All Leads page bodies remain compatibility presentations: Phase 51H-B2 must implement the typed Today read model and Phase 51H-B3 must implement the typed mixed Directory projection before either replacement can be claimed complete.

Phase 51H-B1 changes no schema, migration, SQLite authority, lifecycle authority, Timeline authority, provider route, AI endpoint, external executor, or legacy-page implementation. Search and History remain deterministic and do not run AI. `+ New BattleField` continues to hand off to the existing reviewed Intake flow until the separately approved Intake convergence phase.

Phase 51H-A adds the approved BattleField-centric Product IA and Visual System v3 in `docs/INOLEAD_PRODUCT_IA_AND_VISUAL_SYSTEM_V3.md`. The five target canonical surfaces are BattleField Workspace, Today, Directory, Review Center, and Settings, plus on-demand Person/Company Context and New BattleField/Intake overlays. Dashboard becomes Today; Leads and Companies converge only at the Directory presentation layer; Lead Intake becomes a capability; and the BattleField History zone remains the dominant navigation. This is documentation-only target direction: current page-state routes and runtime surfaces listed below remain unchanged and compatible.

V3 does not change data authority. `leads`, `companies`, existing Opportunities, BattleFields, `communication_events`, existing Artifact tables, and `content_quality_checks` remain their respective authorities. There is no merged entity table, no new Timeline authority, no route deletion, no implicit AI, and no runtime implementation in Phase 51H-A.

BattleFields is the approved target architecture for InoLead v2. A BattleField is `Lead + Company + existing Opportunity`, with the existing `opportunities` record referenced rather than duplicated. Agentic chat is the target primary workspace, and Conversations, Meetings, Proposals, and Email activity are intended to converge into one unified BattleField Timeline. Audit is intended to move under Settings as Audit & Data Quality.

The target human-facing intelligence surface is a typed Decision Presentation Model built from the evidence-rich Intelligence Source Layer. It must not be assembled through frontend parsing, string slicing, regex extraction, arbitrary truncation, or clipped reports. Inference-driven stage transitions and implicit AI execution are forbidden. AI may run only after an explicit user request, a user-confirmed workflow action, or a separately enabled, narrowly scoped, explicitly approved bounded automation.

Phase 51B locks the architecture contract before migration: all three identity references are required; the Lead must be explicitly linked to the existing Opportunity and the Opportunity must belong to the Company. Future `battlefields.lifecycle_stage` is the sole engagement-state authority after controlled activation. Current `deriveEngagementLifecycle()` remains a read-only source of suggestions, while `opportunities.stage` remains a legacy/commercial compatibility field with no automatic synchronization. `communication_events` remains Timeline authority; `sales_artifacts`, `artifact_versions`, and `artifact_exports` remain Artifact authorities; and `content_quality_checks` remains non-Boolean quality authority. Ambiguous relationships must enter a dedicated durable Needs Mapping workflow and must never be resolved through first-row selection or guessing. AI/workflow-proposed mutations use replay-protected Action Requests.

Phase 51C implements the first guarded backend foundation through migration `2026-08-04-battlefields-backend-foundation-v1`. It adds protected BattleField identity, durable Needs Mapping, Action Requests, approved nullable references, Artifact Version provenance/current-version integrity, deterministic unambiguous backfill and lifecycle seeding, read routes, and confirmed local Stage mutation. Validation uses an in-memory disposable SQLite fixture; the primary user database is not opened by the test path. No frontend, redirect, AI generation, external mutation, or automatic Opportunity/BattleField Stage synchronization is introduced. Existing data, Opportunities, communication events, routes, pages, integrations, and compatibility surfaces remain in place.

Phase 51C-V, completed through corrective subphase 51C-VF, validates the actual Phase 51C migration twice on a removed SQLite online-backup copy of the explicitly identified authoritative pre-51C database. The result is `PASS_WITH_REVIEW_QUEUE`: migration tracking is exactly one record after both runs; 67 BattleFields and 216 open Mapping Issues are stable; all legacy digests and `opportunities.stage` are unchanged; SQLite integrity is `ok`; and zero foreign-key violations were introduced. Fifteen violations in legacy analysis tables are proven pre-existing and unchanged. The source main database and WAL remained unchanged; an already-existing SHM coordination sidecar changed and is recorded as a narrow warning rather than false migration debt. Phase 51D behavior was not part of that validation run.

Phase 51D adds the local command-safety and operational-integration layer through migration `2026-08-04-battlefields-command-safety-v1`. BattleField reads remain enabled, while Stage commands, Mapping resolution, and compatibility adapters are separately and explicitly activated; external executors remain hard-disabled. Typed local actor attribution, compare-and-set preconditions, idempotency, immutable execution attempts, Mapping Issue resolve/ignore/defer/reopen commands, and allowlisted adapters for existing Events, Meetings, Artifacts, and Leads are implemented. `communication_events` remains the only Timeline authority. No frontend, AI/provider call, external mutation, implicit execution, automatic Stage inference, or `opportunities.stage` synchronization is introduced.

Phase 51E adds typed operator read projections and a restrained BattleFields review surface. The implemented `battlefields` page-state route provides Overview, BattleFields, Mapping Review, and Operations areas; it preserves every existing route and adds only one navigation entry. Storage JSON is projected into readable allowlisted fields by the backend. Mapping and activation commands retain Phase 51D compare-and-set, actor, confirmation, and idempotency contracts. Opening the route, a drawer, or a filter never runs AI or a mutation. This is an operator review surface, not the final chat-first BattleField workspace.

Phase 51F adds the first implemented single-BattleField operational shell through the additive `battlefieldWorkspace` page state and cohesive read endpoints at `/api/battlefields-workspace/:id` and `/api/battlefields-workspace/:id/timeline`. Entry requires an exact stored BattleField ID, and the backend rejects any missing or inconsistent Lead/Company/Opportunity relationship without guessing or repair. The desktop shell presents compact identity context, a dominant chronological Timeline, and deterministic unresolved-work context; mobile uses explicit Identity, Timeline, and Current Work panes. Every Timeline row still originates from `communication_events`; Meetings and Artifacts only enrich those rows or appear as compact stored context. Stage suggestions remain read-only, Content Quality remains non-Boolean, `opportunities.stage` is untouched, and no AI, mutation, external execution, redirect, schema change, or legacy-page removal occurs on load, filtering, inspection, or refresh.

Phase 51G-A locks the Direct Customer Digital Transformation offer architecture before any AI Composer or Outreach implementation. Current source has no single structured commercial-relationship authority: Lead category/message fields are free text, relationship classification can be inferred from several inputs, and Artifact metadata is only a snapshot. The approved future authority is an explicit, reviewed Opportunity-scoped strategy discriminator; unknown and legacy records are not guessed. For Direct Customer Opportunities, a versioned Industry Playbook informs an evidence-backed Company Transformation Map, while Company InoFit remains Company-level offer-selection authority. Reviewed Initiatives may be explicitly promoted only into the existing `opportunities` authority. Opportunity InoFit defines the selected thesis, a versioned Proposal uses existing Artifact tables, and one Proposal-backed thesis feeds Outreach. Partner/Reseller and Investor/Strategic paths remain separate. Phase 51G-A changes documentation only and performs no migration, prompt, runtime, UI, AI, data, or integration work.

Phase 51G-B locks the non-executable Digital Transformation persistence and typed contract before implementation. Commercial Strategy is a strict versioned extension of the existing Opportunity, with reviewed values `unknown`, `direct_customer`, `partner_reseller`, `investor`, and `strategic_relationship`; compatibility signals never become authority automatically. The contract defines versioned Capability Library, stable Industry taxonomy, reviewed Company classification, versioned Playbooks and Company Transformation Maps, typed Initiatives/Claims/Evidence references, explicit Initiative promotion into the existing Opportunity authority, additive InoFit versions, Artifact Version and Communication Event provenance, typed APIs, proportional confirmation, CAS, idempotency, no-backfill, archive, seed, and fixture rules. It creates no schema, migration registration, runtime route, UI, AI execution, provider call, database access, or external mutation.

Phase 51G-UI implements the chat-first BattleField workspace and three-zone navigation convergence without changing schema or authority boundaries. The exact stored BattleField ID remains the only workspace identity; pinned and recent History use persisted BattleFields plus actual `communication_events` activity. The compact header, unified message-and-operational Timeline, disabled AI composer shell, on-demand Context Drawer, mobile History sheet, deterministic search, and read-only empty/error states are implemented. Existing Communication operations are reused only behind their established review and confirmation controls. Conversations, Meetings, and Proposals are removed from primary navigation but their page-state routes remain available; `battlefields` remains the separate operator/review surface. No AI generation endpoint, implicit AI, migration, Stage inference, external executor, or automatic mutation is introduced.

All existing v1 content below is preserved for repository history and compatibility context. Where it describes an older product direction or roadmap, the v2 documents supersede that direction without erasing the historical record:

- `docs/INOLEAD_PRODUCT_VISION_V2.md`
- `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`
- `docs/INOLEAD_UI_UX_SYSTEM_V2.md`
- `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`
- `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md`
- `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md`

## 1. Project Identity

- Product name: InoLead Local CRM.
- Business owner: HamidReza / InoFamily, as indicated by the product context, outreach signature, and local CRM positioning.
- Main purpose: a local-first lead intelligence and outreach CRM for Oman/GCC business development. It turns Google Sheet rows, LinkedIn-profile PDFs, account context, P3/B3 intelligence, InoFit offer logic, outreach drafts, replies, meetings, and follow-ups into a review-first sales workflow.
- Local-first nature: the app runs locally with a React/Vite frontend, Express backend, and SQLite database. Google, Gmail, Calendar, Sheets, and Gemini/Vertex are integrations, not the primary datastore.
- InoFamily positioning: InoFamily is positioned as a builder of custom enterprise software, workflow systems, dashboards, internal platforms, and owned source-code systems for strategic business needs.
- Oman/GCC context: the CRM is optimized for Omani and GCC lead research, relationship building, partnership/investment/consulting angles, respectful executive outreach, bilingual Persian/English UI needs, and culturally careful communication.

## 2. Non-Negotiable Rules

These rules override convenience and speed.

- Never rename `WebAdress`; preserve Google Sheets compatibility exactly.
- Never reset, delete, or destructively migrate SQLite data.
- Use additive, idempotent, non-destructive migrations only.
- No AI on page load.
- No AI on every keystroke.
- No auto-send.
- LinkedIn and WhatsApp are copy-only workflows.
- Gmail send requires explicit user confirmation.
- Google Calendar, Meet, Docs, Slides, and Drive mutations require explicit user confirmation.
- No raw JSON or `[object Object]` may appear in UI.
- No secrets or tokens may be exposed to the frontend.
- Do not inspect, print, summarize, copy, or expose `.env.local` secrets.
- Do not add new behavior to `frontend/src/pages/legacy-pages.tsx`.
- All generated content must be reviewable and editable before use.
- Content that is sent, copied, exported, or saved as final must have a review path.
- Every implementation phase must run `npm run lint:structure`, `npm run typecheck`, `npm run check`, and `npm run build`.
- Every implementation phase must create or update an appropriate report under `docs/quality/`.
- Future clean source archives must respect `.gitignore` and exclude `.env.local`, SQLite databases, `node_modules`, `dist`, `.DS_Store`, `__MACOSX`, build artifacts, uploads, and runtime data.

## 3. Current Technical Stack

- Frontend: React 19, Vite 6, TypeScript 5.7, lucide-react icons.
- Backend: Node.js, Express 4, TypeScript, CommonJS output.
- Database: local SQLite through `better-sqlite3`, WAL mode, foreign keys enabled.
- AI provider/service layer: backend facade in `backend/src/services/ai/core.ts` and `backend/src/services/ai/aiClient.ts`, with task policy in `backend/src/services/ai/tasks.ts` and backend-only routing in `backend/src/services/ai/providerRouter.ts`. Google/Gemini/Vertex supports search-heavy discovery, enrichment, grounding, and selected workflows. Azure OpenAI is available for selected review, messaging, reasoning, B3, proposal, meeting-prep, and quality workflows according to current routing. AWS Bedrock adapters remain reserved/pending and are excluded from normal task policy until account access and runtime compatibility are verified.
- Google integrations: OAuth, Google Sheets, Google Calendar/Meet, Gmail, and Google Cloud ADC reauth endpoint. Implemented behind backend service facades in `backend/src/services/google/`.
- File/PDF handling: `multer` upload middleware and `pdf-parse` extraction.
- Validation: Zod schemas in `backend/src/schemas/`.
- Build/check commands:
  - `npm run lint:structure`
  - `npm run typecheck`
  - `npm run check`
  - `npm run build`
  - backend-only: `npm run check --workspace backend`, `npm run build --workspace backend`
  - frontend-only: `npm run build --workspace frontend`

## 4. Repository Structure

Important current paths:

- Root:
  - `package.json`: workspace scripts and shared commands.
  - `scripts/lint-structure.mjs`: structural guardrails.
  - `scripts/clean.mjs`: cleanup utility; local data is excluded unless explicitly requested.
  - `docs/quality/*.md`: phase reports and source-of-truth implementation history.
  - `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`: this handoff document.
  - `AGENTS.md`: short operational rules for future coding agents.
- Frontend:
  - `frontend/src/main.tsx`: React entrypoint.
  - `frontend/src/app/App.tsx`: app shell, navigation, route selection.
  - `frontend/src/app/routes.ts`: route/page type list.
  - `frontend/src/app/providers.tsx`: provider surface.
  - `frontend/src/pages/`: page-level screens including Dashboard, All Leads, Lead Profile, Companies, Company Profile, Lead Automation, Conversation Workspace, Meetings Workspace, and legacy pages.
  - `frontend/src/components/layout/`: command shell and global app layout.
  - `frontend/src/components/ui/`: shared premium primitives, chips, modals, drawers, empty states.
  - `frontend/src/components/intelligence/`: reusable decision brief/deck/intelligence surfaces.
  - `frontend/src/components/dashboard/`: command-center dashboard modules.
  - `frontend/src/components/leads/`: lead profile, operational cards, filters, queues, P3 carousel.
  - `frontend/src/components/companies/`: company intelligence panels.
  - `frontend/src/components/automation/`: lead automation studio components.
  - `frontend/src/components/messages/`: conversation/outreach workspace components.
  - `frontend/src/components/meetings/`: meetings workspace components currently present in source.
  - `frontend/src/components/quality/`: content quality badge/panel/drawer.
  - `frontend/src/api/`: frontend API clients by feature.
  - `frontend/src/types/`: shared frontend type models.
  - `frontend/src/styles/`: design tokens, premium shell, page-specific CSS, print styles.
- Backend:
  - `backend/src/server.ts`: backend startup.
  - `backend/src/app.ts`: Express app composition and route mounting.
  - `backend/src/db.ts`: base schema, migration runner, SQLite connection.
  - `backend/src/db/*.ts`: additive migrations.
  - `backend/src/db/repositories/`: DB repository boundaries.
  - `backend/src/routes/`: modular API routes.
  - `backend/src/services/`: business logic, AI, Google, automation, communication, meetings, audit.
  - `backend/src/services/briefs/`: deterministic decision brief services.
  - `backend/src/services/audit/`: audit and reprocessing services.
  - `backend/src/schemas/`: Zod request schemas.
  - `backend/standards/`: InoLead source standards and ethical rules.
  - `backend/data/`: runtime SQLite data; must not be included in clean source archives.
  - `backend/uploads/`: runtime uploads; must not be included in clean source archives.

## 5. Current Architecture

- Frontend shell and routing: `App.tsx` keeps a local `page` state, persists the selected route in localStorage, applies RTL/LTR and language state, and renders the selected page inside `AppShell`.
- Backend modular routing: `backend/src/app.ts` mounts feature routers under `/api`: health, dashboard, companies, company matching, settings, leads, followups, PDF, automation, audit, briefs, Google, meetings, sync, communication, and content quality.
- Service/repository boundaries: routes parse/validate input and delegate to services or repositories. Repositories isolate direct SQL for entities such as companies, B3 profiles, InoFit offers, automation runs, communication events, decision briefs, audit runs, and content quality checks.
- AI service facade and provider router: `aiClient.ts` re-exports `core.ts` functions, while requested AI tasks are resolved by the backend-only provider router. UI actions call backend routes explicitly. Google/Gemini/Vertex and Azure OpenAI are selected by current task policy; AWS Bedrock remains reserved/pending. No provider credentials or provider-specific runtime payloads reach the frontend.
- Google service facades: `googleAuth`, `googleSheets`, `googleCalendar`, and `googleGmail` re-export functions from Google core services. Google mutations are behind explicit API calls.
- Local SQLite persistence: `db.ts` creates base tables and applies migrations in order. Runtime data is local.
- Account-based intelligence model: Phase 4 introduced company/account tables and scoped intelligence while preserving legacy lead-level data.
- Communication timeline: Phase 14 introduced `communication_events` as the source of truth for drafts, sent messages, replies, follow-ups, and future artifact handoffs.
- Content quality gate: Phase 14B introduced stored deterministic and optional AI quality checks.
- Audit/reprocessing backend: Phase 9 introduced deterministic intelligence audit and guarded reprocessing queues.
- Meetings lifecycle: source contains a Meetings Workspace, additive meeting lifecycle migration, routes, services, UI, Timeline integration, and Content Quality gates. Phase 15 validation is recorded in `docs/quality/archive/phase-reports/18_meetings_workspace_report.md`.
- Sales artifacts: source contains additive `sales_artifacts`, `artifact_versions`, `artifact_exports`, and `brand_assets` persistence plus the Proposal Studio. Phase 16 is recorded in `docs/quality/archive/phase-reports/19_proposal_presentation_export_studio_report.md`. V2 must inspect and adapt these current compatibility models instead of assuming that a new Artifact table is absent.

## 6. Core Domain Model

- Lead: an individual person. Lead data includes identity, role, contact methods, priority, message state, P3 intelligence, and lead-entry fit.
- Company / Account: an organization. Companies can exist independently from leads.
- Lead-company role: a link between a lead and a company, including role title, primary flag, confidence, and source.
- P3: person/profile intelligence. P3 belongs to Lead.
- B3: business/account intelligence. B3 belongs to Company, not Lead. Legacy `b3_analysis` remains readable for backward compatibility.
- Company InoFit: account-level fit and offer logic. It belongs to Company.
- Lead Entry InoFit: explains how to enter a company through a specific lead. It belongs to Lead plus Company context.
- Opportunity InoFit: opportunity-scoped fit and offer logic. It belongs to Opportunity.
- Outreach: generated or reviewed message content for a lead, but it must use company context where available.
- Communication Event: timeline record for drafts, sent messages, copied messages, replies, follow-ups, meeting/proposal/presentation handoffs, and future artifact placeholders.
- Decision Brief: short operational recommendation used by dashboard, lead profile, company profile, and meeting prep. Briefs are not long reports.
- Content Quality Check: stored validation result for generated/reviewed content. It contains status, score, issues, warnings, suggestions, blocked reasons, and confidence.
- Audit Finding: deterministic issue found by the audit system, such as missing data, stale briefs, missing B3, weak message, or unresolved company match.
- Reprocessing Job: guarded queue that can apply safe deterministic fixes or prepare selected AI-refresh work without silent overwrite.
- Meeting: scheduled or proposed conversation linked to lead/company and communication events. Current source includes meeting brief, transcript, summary, and post-meeting follow-up support.
- Sales Artifact: current proposal/deck/exportable content model backed by `sales_artifacts`, `artifact_versions`, `artifact_exports`, and Content Quality integration. V2 uses Artifact as a logical target concept and must decide additively how the existing model is adapted, without silently overwriting version history.

## 7. Database and Migrations

Base tables created in `backend/src/db.ts`:

- `schema_migrations`
- `settings`
- `google_tokens`
- `leads`
- `p3_analysis`
- `b3_analysis` legacy lead-level B3
- `inofit_offers` legacy name, later migrated/scoped by Phase 4
- `outreach_events` legacy outreach table
- `followups`
- `meetings`
- `sync_logs`
- `lead_pdf_sources`

Additive/current migration files:

- `backend/src/db/accountBasedMigration.ts`
  - migration id: `2026-06-27-account-based-intelligence-v1`
  - creates `companies`, `lead_company_roles`, `b3_profiles`, scoped `inofit_offers`, `opportunities`, `opportunity_leads`, `source_evidence`, `company_match_candidates`, `automation_runs`, `decision_briefs`
  - adds nullable `leads.primary_company_id`
  - renames old `inofit_offers` to `inofit_offers_legacy` when needed
  - backfills companies, roles, scoped InoFit, company B3 where safe, and source evidence
- `backend/src/db.ts`
  - migration id: `2026-06-27-add-operational-indexes`
  - migration id: `2026-06-27-company-matching-v1`
  - migration id: `2026-06-27-decision-brief-system-v1`
- `backend/src/db/intelligenceAuditMigration.ts`
  - creates `intelligence_audit_runs`, `intelligence_audit_items`, `reprocessing_jobs`, `reprocessing_job_items`
- `backend/src/db/communicationEventsMigration.ts`
  - migration id: `2026-06-29-communication-events-v1`
  - creates `communication_events`
  - backfills legacy outreach, replies, follow-ups, and meetings into timeline events
- `backend/src/db/contentQualityChecksMigration.ts`
  - migration id: `2026-06-30-content-quality-checks-v1`
  - creates `content_quality_checks`
- `backend/src/db/meetingLifecycleMigration.ts`
  - migration id: `2026-06-30-meeting-lifecycle-v1`
  - adds meeting lifecycle columns and creates `meeting_summaries`, `meeting_brief_reviews`, `meeting_source_events`, `meeting_transcripts`
- `backend/src/db/salesArtifactsMigration.ts`
  - migration id: `2026-06-30-sales-artifacts-v1`
  - creates `brand_assets`, `sales_artifacts`, `artifact_versions`, and `artifact_exports`
- `backend/src/db/battlefieldsMigration.ts`
  - migration id: `2026-08-04-battlefields-backend-foundation-v1`
  - creates `battlefields`, `battlefield_mapping_issues`, and `action_requests`
  - adds guarded BattleField/Action Request/Artifact references to `communication_events`, BattleField scope to `meetings` and `sales_artifacts`, and version/current-quality provenance fields to existing Artifact tables
  - backfills only exact unambiguous identities and creates durable review issues for zero/multiple candidates
  - seeds lifecycle once from chronological communication evidence; it does not synchronize `opportunities.stage`
- `backend/src/db/battlefieldsCommandSafetyMigration.ts`
  - migration id: `2026-08-04-battlefields-command-safety-v1`
  - creates command-capability activation, immutable Action Request attempts, and local command audit persistence
  - adds typed actor/source/expected-state provenance to existing `action_requests`
  - enables reads only by default; all controlled writes are disabled and external executors cannot be enabled in Phase 51D
- `backend/src/db/digitalTransformationDataFoundationMigration.ts`
  - migration id: `2026-08-08-digital-transformation-data-foundation-v1`
  - registered after notification states
  - creates the approved additive Digital Transformation persistence foundation and two nullable/CAS InoFit extension fields
  - seeds one non-active draft Capability Library version with exactly 12 approved definitions
  - performs no Industry/Playbook seed, historical adoption, InoFit backfill, Opportunity/BattleField creation, or provenance fabrication

Legacy tables must remain readable:

- `b3_analysis`
- `inofit_offers_legacy`
- `outreach_events`
- `followups`
- original lead columns used by Google Sheets

Destructive migrations are forbidden. Existing legacy data must remain usable while new account-based records are added alongside it.

## 8. API Map

All routes are mounted under `/api`.

BattleFields backend foundation:

- `GET /battlefields`, `/battlefields/pinned`, `/battlefields/:id`, `/battlefields/:id/timeline`, `/battlefields/:id/context`, `/battlefields/:id/stage-suggestion`, `/battlefields/:id/action-requests`: typed BattleField reads.
- `GET /battlefield-mapping-issues`: durable mapping-review reads.
- `POST /battlefields`: explicit creation from a validated full Lead/Company/Opportunity identity.
- `POST /battlefields/:id/action-requests`: creates a local Stage Action Request only.
- `POST /action-requests/:id/confirm`, `/ignore`, `/cancel`, `/retry`: idempotent local Action Request commands. Phase 51C activates no external executor.
- `GET /battlefield-command-activation`: reads independent local command-capability state.
- `POST /battlefield-command-activation/:capability/confirm`: explicitly confirmed compare-and-set activation/deactivation; external executors remain hard-disabled.
- `GET /action-requests/:id/attempts`: immutable local execution-attempt history.
- `POST /battlefield-mapping-issues/:id/resolve`, `/ignore`, `/defer`, `/reopen`: explicit Mapping Issue commands with actor attribution, stale-state protection, idempotency, and preserved review evidence.
- `GET /battlefields-review/summary`: live operator counts for BattleFields, Mapping Issues, Action Requests, and disabled capabilities.
- `GET /battlefields-review/battlefields`, `/battlefields-review/battlefields/:id`: paginated typed BattleField list and compact detail projection with read-only Stage suggestion, recent Timeline, related Mapping Issues, Action Requests, and attempts.
- `GET /battlefields-review/mapping-issues`, `/battlefields-review/mapping-issues/:id`: paginated Mapping Review projections with readable entity/candidate identities, compare-and-set state, validity, and safe links; raw SQLite JSON columns are not exposed.
- `GET /battlefields-review/activation`, `/battlefields-review/action-requests`, `/battlefields-review/command-audit`: typed Operations projections for capability state, Action Requests, immutable attempts, and recent command activity.
- `GET /battlefields-workspace/:id`: cohesive typed read projection for one exact valid BattleField identity, health, initial paginated Timeline, Meetings, Artifacts, Mapping Issues, Action Requests, capabilities, and deterministically ordered unresolved work.
- `GET /battlefields-workspace/:id/timeline`: paginated and category-filtered Timeline read. Rows are ordered by persisted sent/created time ascending with Communication Event ID as the tie-breaker; every row originates from `communication_events`.

Health/dashboard:

- `GET /health`: service health.
- `GET /dashboard`: legacy dashboard summary.
- `GET /dashboard/command-center`: deterministic cached command center, decision briefs, urgent queues, audit signal.

Leads:

- `GET /leads`: list leads; supports `view=not-sent` and `view=archived`.
- `GET /leads-operational-context`: operational truth for All Leads, company state, intelligence readiness, audit hints.
- `POST /leads`: create lead, complete staged automation if provided, optional auto sheet push.
- `POST /leads/duplicates`: duplicate check.
- `GET /leads/:id`: lead detail.
- `PUT /leads/:id`: update lead.
- `GET /leads/:id/source-evidence`: lead evidence.
- `POST /leads/:id/mark-sent`, `/mark-replied`, `/archive`, `/restore`: lifecycle actions.

Companies/accounts:

- `GET /companies`: company list with known leads, B3/InoFit status, opportunity summary.
- `POST /companies`: create company.
- `GET /companies/:id`: company profile bundle.
- `PATCH /companies/:id`: update company.
- `GET /companies/:id/source-evidence`: company evidence.
- `GET /companies/:id/timeline`: account activity timeline.
- `GET /companies/:id/leads`: linked leads.
- `GET /companies/:id/opportunities`: opportunities.
- `POST /companies/:id/generate-b3`: explicit company B3 generation/reuse.
- `POST /companies/:id/generate-inofit`: explicit company InoFit generation/reuse; requires B3.

Company matching:

- `POST /companies/match`: match or apply company match.
- `GET /company-match-candidates`: pending candidates.
- `POST /company-match-candidates/:id/accept`: accept candidate and link lead.
- `POST /company-match-candidates/:id/reject`: reject, optionally create new company.
- `POST /company-match-candidates/:id/ignore`: leave unassigned.

Automation:

- `POST /ai/analyze-lead`: legacy AI analysis.
- `GET /automation/runs/:id`: automation run status.
- `POST /automation/check-pdf-duplicate`: duplicate preview from PDF.
- `POST /automation/research-from-pdf`: staged account-aware PDF research.
- `POST /automation/run-from-pdf`: full account automation from PDF.
- `POST /automation/research-from-lead`: run automation on existing lead.
- `POST /automation/b3`: generate/reuse company B3.
- `POST /automation/opportunities`: generate InoFit/opportunity fit.
- `POST /automation/outreach`: generate selected outreach.
- `POST /leads/:id/build-p3`, `/build-b3`, `/build-inofit`: explicit missing-intelligence actions from lead surfaces.

Conversations/communication events:

- `GET /conversations`: queue/list workspace data.
- `GET /leads/:id/communication-events`: lead timeline.
- `POST /leads/:id/communication-events`: create event.
- `PUT /communication-events/:id`: update event.
- `POST /communication-events/:id/replace`: replace current draft with versioning.
- `POST /communication-events/:id/mark-sent`: explicit sent confirmation.
- `POST /communication-events/:id/record-copy`: record manual copy.
- `POST /leads/:id/replies`: capture reply.
- `POST /communication-events/:id/generate-response`: explicit suggested response generation.
- `POST /leads/:id/generate-follow-up`: explicit no-reply follow-up draft.
- `POST /leads/:id/generate-outreach`: explicit outreach draft.
- `POST /leads/:id/communication-handoff`: meeting/proposal/presentation handoff event only.

Content quality:

- `POST /content-quality/check`: deterministic quality check.
- `POST /content-quality/ai-review`: optional AI review with `confirm: true`; does not rewrite content.
- `GET /content-quality/entity/:entityType/:entityId`: list checks.
- `GET /content-quality/:id`: get one check.

Audit/reprocessing:

- `POST /audit/intelligence/run`: deterministic audit run.
- `GET /audit/intelligence/runs`: list runs.
- `GET /audit/intelligence/runs/:id`: run detail.
- `GET /audit/intelligence/items`: filter items.
- `POST /audit/intelligence/items/:id/resolve`: resolve item.
- `POST /audit/intelligence/items/:id/ignore`: ignore item.
- `POST /reprocessing/jobs`: create guarded job.
- `GET /reprocessing/jobs`, `GET /reprocessing/jobs/:id`: inspect jobs.
- `POST /reprocessing/jobs/:id/run`: run with explicit confirmation.
- `POST /reprocessing/jobs/:id/cancel`: cancel.

Google/Sheets/Gmail/Calendar/Meet:

- `GET /google/status`: OAuth status, no token exposure.
- `GET /google/auth-url`: OAuth start URL.
- `GET /google/oauth-callback`: OAuth callback.
- `POST /google/disconnect`: disconnect.
- `POST /google-cloud/reauth`: starts local Google Cloud ADC login.
- `POST /google/sheets/test`: test sheet access.
- `POST /google/sheets/pull`: pull leads from sheet.
- `POST /google/sheets/push`: push leads to sheet.
- `POST /google/calendar/test`: test Calendar access.
- `GET /google/calendar/events`: list calendar events.
- `POST /google/calendar/create-event`: explicit Calendar/Meet event creation.
- `GET /google/gmail/messages`: list Gmail messages.
- `POST /google/gmail/send`: explicit Gmail send.

Settings/sync logs:

- `GET /settings`, `PUT /settings`: sheet settings and sync mode.
- `GET /sync/logs`: sync log list.

Meetings:

- `GET /meetings`, `POST /meetings`: legacy meeting list/create.
- `GET /meeting-workspace`: meeting lifecycle workspace.
- `GET /meeting-workspace/:kind/:id`: meeting/opportunity detail.
- `POST /meeting-opportunities/:id/propose`: record proposed meeting times.
- `POST /meeting-workspace/manual`: create local meeting.
- `POST /meeting-workspace/calendar`: create Google Calendar/Meet meeting with confirmation.
- `POST /meetings/:id/brief/generate`, `/brief/review`: prep brief lifecycle.
- `POST /meetings/:id/held`: mark held.
- `POST /meetings/:id/transcripts`: explicit transcript/notes import.
- `POST /meetings/:id/summary/generate`, `/summaries`: draft/save summary.
- `POST /meetings/:id/post-follow-up/generate`, `/post-follow-up/:eventId/mark-sent`: post-meeting follow-up.
- `POST /meetings/:id/handoffs`: meeting-to-proposal/presentation/scope handoffs.

## 9. Frontend Route Map

The app uses page-state routing, not a browser router.

Phase 51H-A defines a future route-transition contract without implementing it: `dashboard` becomes the compatibility key/alias for Today; `leads` and `companies` become compatibility routes for Directory filters; `profile` and `companyProfile` become direct compatibility containers for Person/Company Context; `automation` becomes compatibility for New BattleField/Intake; `conversations`, `meetings`, and `proposals` later adapt to exact BattleField context; `battlefields` evolves into Review Center; and `battlefieldWorkspace` plus `settings` remain canonical. Audit, emails, logs, and archived routes remain compatible until replacement parity, QA, and separately approved redirect/removal phases. No route has been redirected or deleted in 51H-A.

The list below describes current implemented routes. Phase 51G-UI implements the three-zone System/History/bottom sidebar and removes Conversations, Meetings, and Proposals from primary navigation. Phase 51H-C1 adapts `profile` and `companyProfile` to render the shared Entity Context as a full page while preserving those page-state keys. Phase 51H-C2 adds the canonical New BattleField overlay without redirecting or deleting the `automation` page-state compatibility route. Other current page-state routes and pages remain available for compatibility and may later be adapted or redirected; they have not been deleted or redirected. Audit remains available through its current compatibility surface until a later Settings convergence phase.

- Dashboard (`dashboard`)
  - Purpose: decision/action command center.
  - Data source: `/dashboard/command-center`.
  - Components: `DashboardHero`, `WatchRail`, `UrgentQueue`, `DecisionBriefDeck`, drilldown/detail modals.
  - AI on load: no; deterministic cached brief refresh only.
  - Safety: summary surfaces only, no long report dumps.
- All Leads (`leads`)
  - Purpose: operational lead manager, work queues, filters, bulk actions.
  - Data source: `/leads`, `/leads-operational-context`, audit APIs as needed.
  - Components: `LeadWorkQueue`, `LeadOperationalCard`, `LeadFilters`, `LeadBulkActions`, intelligence chips.
- BattleFields (`battlefields`)
  - Purpose: review-first operator surface for BattleField identities, Mapping Issues, local capability activation, Action Requests, attempts, and command audit.
  - Data source: `/battlefields-review/*` typed read projections plus existing Phase 51D command endpoints for explicit confirmed actions.
  - Areas: Overview, BattleFields list/detail drawer, Mapping Review queue/detail/confirmation, and Operations.
  - Safety: no AI or mutation on route/drawer/filter load; ambiguous candidates are never preselected; Stage suggestions remain read-only; external executors remain hard-disabled.
  - Compatibility: one additive navigation entry; all existing page-state routes and navigation entries remain active.
  - AI on load: no.
  - Safety: lead status and company truth must reflect stored data.
- BattleField Workspace (`battlefieldWorkspace`)
  - Purpose: one selected exact `Lead + Company + existing Opportunity` chat-first operational workspace with a dominant unified Timeline.
  - Entry: only from an exact stored BattleField ID in History, the operator list/detail, or an exact Mapping link; no Lead-only, Company-only, title-based, first, or latest inference. The exact selected ID is persisted for refresh restoration.
  - Data source: `/battlefields-workspace/:id`, its paginated `/timeline` endpoint, and read-only `/battlefields-workspace-history` for pinned/recent navigation.
  - Layout: compact header, central message-and-operational stream, disabled AI composer shell, and on-demand Context Drawer; mobile uses an overlay History sheet and full-height context surface rather than permanent rails.
  - Safety: identity integrity is verified before rendering; typing and Global Ask focus do not call AI; Stage suggestion is read-only; viewing, filtering, searching, paging, opening context, and refresh are read-only.
  - Compatibility: `battlefields` remains the operator/review surface. Legacy Conversation, Meeting, and Proposal routes remain active even though they are no longer primary sidebar destinations.
- Lead Profile (`profile`)
  - Purpose: direct-route compatibility container for the shared read-only Person Context.
  - Data source: `/entity-context/person/:id`, a bounded projection rooted in `leads` with explicit primary-Company linkage and exact related BattleFields.
  - Components: shared `EntityContextPage` and Person Context sections; the former Lead Profile source remains preserved but is no longer rendered as the route body.
  - AI on load: no.
  - Safety: P3 remains Lead-level; communication summary is not a second Timeline; exact BattleField actions never infer first/latest identity.
- Companies (`companies`)
  - Purpose: account list and company intelligence overview.
  - Data source: `/companies`.
  - Components: company list and action cards.
  - AI on load: no.
- Company Profile (`companyProfile`)
  - Purpose: direct-route compatibility container for the shared read-only Company Context.
  - Data source: `/entity-context/company/:id`, a bounded projection rooted in `companies` with People, Opportunities, exact BattleFields, Artifacts, evidence, B3, InoFit, and data quality.
  - Components: shared `EntityContextPage` and Company Context sections; the former Company Profile source remains preserved but is no longer rendered as the route body.
  - AI on load: no.
  - Safety: stored B3 and Company InoFit are read-only; legacy industry text is labeled; future Digital Transformation context is not inferred.
- Lead Automation (`automation`)
  - Purpose: review-first PDF/existing-lead automation studio.
  - Data source: automation APIs and leads APIs.
  - Components: `PdfUploadCard`, `AutomationStepper`, `CompanyMatchPanel`, `AutomationResultPreview`, `SourceEvidencePreview`, `OutreachDraftPanel`.
  - AI on load: no; AI only after explicit button clicks.
  - Safety: duplicate PDFs are blocked early; existing lead overwrite requires confirmation; company matching gates company intelligence.
- Conversations (`conversations`)
  - Purpose: outreach, replies, follow-ups, commercial handoffs.
  - Data source: `/conversations`, `/leads/:id/communication-events`, content quality APIs.
  - Components: queue rail, review panel, context rail, message/reply/follow-up/quality drawers.
  - AI on load: no.
  - Safety: LinkedIn/WhatsApp copy-only, Gmail confirmation-only, quality gate before reviewed/sent state.
- Meetings (`meetings`)
  - Purpose: meeting lifecycle workspace currently present in source.
  - Data source: `/meeting-workspace` and meeting lifecycle endpoints.
  - Components: `MeetingQueueRail`, `MeetingReviewPanel`, `MeetingContextRail`, meeting drawers.
  - AI on load: no; brief/summary/follow-up AI actions are explicit.
  - Safety: Google Calendar/Meet creation requires confirmation; transcript import is explicit.
- Archive/Nurture (`archived`)
  - Purpose: legacy archived lead list.
  - Data source: `/leads?view=archived`.
  - Components: legacy `LeadList`.
  - AI on load: no.
- Emails (`emails`)
  - Purpose: legacy email helper surface.
  - Data source: legacy Google/Gmail endpoints where used.
  - AI on load: no.
- Settings (`settings`)
  - Purpose: Google/Sheets/sync settings.
  - Data source: `/settings`, Google status/test/pull/push routes.
  - Safety: no secret exposure.
- Sync Logs (`logs`)
  - Purpose: legacy sync log viewer.
  - Data source: `/sync/logs`.

## 10. Phase History

Phase 0 Cleanup/Safety (`00`-`03` reports):

- Changed: repo hygiene, API safety, PDF/database safety, operational indexes, verification checklist.
- Important files: cleanup reports, structure lint, base docs.
- Safety: preserve SQLite, exclude runtime artifacts, verify Google/PDF/database risk areas.
- Risks: external Google OAuth/scopes can still expire; local environment secrets must remain local.
- Deferred: deeper modularization and account model.

Phase 1 Frontend Extraction (`04_frontend_extraction_report.md`):

- Changed: frontend extraction out of the initial monolithic surface.
- Important files: frontend page/component structure.
- Safety: compatibility boundary preserved.
- Risks/deferred: further extraction order documented.

Phase 2 Design Tokens (`05_design_tokens_report.md`):

- Changed: design token foundation.
- Important files: `frontend/src/styles/tokens.css`, base/style imports.
- Safety: no runtime behavior change.
- Deferred: full page redesign.

Phase 3 Backend Modularization (`06_backend_modularization_report.md`):

- Changed: backend app/server/routes/services modularized.
- Important files: `backend/src/app.ts`, `backend/src/server.ts`, `backend/src/routes/*`, `backend/src/services/*`.
- Safety: integration routes preserved.
- Deferred: account/company tables and data migration.

Phase 4 Account-Based Migration (`07_account_based_migration_report.md`):

- Changed: account-based data model; companies, roles, company-level B3, scoped InoFit, opportunities, evidence, automation runs, decision briefs.
- Safety: existing lead data and legacy lead-level B3/InoFit preserved.
- Risk: some leads may remain unlinked if no safe company match exists.
- Deferred: stronger company matching.

Phase 5 Company Matching / Account Automation (`08_company_matching_pipeline_report.md`):

- Changed: company matching service, candidate lifecycle APIs, account-aware automation pipeline.
- Safety: confidence thresholds, pending confirmation for ambiguous matches, no Google changes.
- Deferred: UI redesign and deeper public crawling.

Phase 6 Decision Briefs (`09_decision_briefs_report.md`):

- Changed: deterministic decision brief system and command center data.
- Safety: no heavy AI by default; cached deterministic generation.
- Deferred: richer AI refinement and UI overhaul.

Phase 7 Premium UI System (`10_ui_system_report.md`):

- Changed: Premium Monochrome Glass Command UI foundation and primitives.
- Safety: no full page redesign yet.
- Deferred: page-specific redesigns.

Phase 8 Dashboard Redesign and Corrections (`11_dashboard_redesign_report.md`):

- Changed: dashboard became a decision/action command center with visual hierarchy, drilldowns, explainability, and fixes through 8B, 8C, and final corrections.
- Safety: no AI on dashboard load; no backend/Google/data compatibility changes.
- Deferred: non-dashboard pages.

Phase 9 Intelligence Audit & Reprocessing Backend (`12_intelligence_audit_reprocessing_report.md`):

- Changed: deterministic audit and guarded reprocessing queue.
- Safety: audit is read-only except audit/queue tables; AI refresh requires explicit selected items and confirmation.
- Deferred: audit UI and broader automatic repairs.

Phase 10 Lead Profile Redesign (`13_lead_profile_redesign_report.md`):

- Changed: lead profile became a compact intelligence workspace.
- Data: lead details, decision brief, related company leads, cached briefs, audit items, source evidence.
- Safety: no AI on load.
- Deferred: further interaction polish.

Phase 11 Company Intelligence UI (`14_company_intelligence_ui_report.md`):

- Changed: Companies and Company Profile account intelligence UI.
- Safety: company B3/InoFit explicit.
- Deferred: truth/audit polish completed in 11B.

Phase 11B Entity UI Truth & Polish (`14b_entity_ui_truth_and_polish_report.md`):

- Changed: audit mapping corrections, completion stack, lead/company/profile truth fixes, dashboard deck micro-fix.
- Risk: legacy location extraction noise remains displayed as stored.
- Deferred: All Leads redesign.

Phase 12 All Leads Redesign (`15_all_leads_redesign_report.md`):

- Changed: operational queues, filters, deck/list/table views, bulk actions, intelligence/audit truth chips.
- Safety: no new AI-on-load behavior.
- Deferred: company match truth correction.

Phase 12B Company Match Truth Correction (`15b_all_leads_company_truth_report.md`):

- Changed: All Leads company truth mapping, queue priority, filters, chips.
- Safety: backend adapter uses live truth; no stored data rewrite.
- Deferred: Lead Automation Studio.

Phase 13 Lead Automation Studio (`16_lead_automation_studio_report.md`):

- Changed: dedicated review-first AI workflow studio replacing routed legacy automation page.
- Safety: duplicate check, company match gates, generated/reused/skipped/pending summary, review before save.
- Deferred: later conversation and meeting workspaces.

Phase 13B Lead Automation UI Layout Fix (`16b_lead_automation_ui_layout_fix_report.md`):

- Changed: command bar overlap, grid/right-rail overlap, save confirmation, responsive behavior.
- Safety: UI-only; no Google/data model changes.
- Deferred: Phase 14 and later.

Phase 14 Conversation & Outreach Workspace (`17_conversation_outreach_workspace_report.md`):

- Changed: conversation workspace, communication timeline, reply capture, suggested response, no-reply follow-up, future artifact event types, commercial handoff.
- Safety: no auto-send; Gmail explicit; LinkedIn/WhatsApp copy-only; proposal/presentation/meeting handoffs are placeholders only.
- Deferred: Meetings lifecycle and Proposal/Presentation/Export Studio.

Phase 14B Content Quality Gate Foundation (`17b_content_quality_gate_foundation_report.md`):

- Changed: stored content quality layer, deterministic checks, optional AI review, conversation integration.
- Safety: AI review requires explicit confirmation and does not rewrite/send/create files.
- Deferred: full Phase 15/16 integrations and audit UI.

Later validated source:

- Phase 15 Meetings validation is documented in archived report `18_meetings_workspace_report.md`.
- Phase 16 Proposal, Presentation & Export Studio is documented in archived report `19_proposal_presentation_export_studio_report.md`.
- These remain current v1 compatibility surfaces while BattleFields is a target architecture.

## 11. Current Known Data Truth

Historical/current-at-report-time observations from quality reports:

- Phase 5 reported 59 existing leads readable on a copied database.
- Phase 5 reported two Phase 4 leads without safely identified company.
- Phase 7 manual verification referenced 63 leads in the UI.
- Phase 12/12B reports include queue/company-truth counts that were valid at report time.
- Phase 14 introduced communication event backfill and timeline event counts at report time.
- Phase 14B reported deterministic content quality examples and existing database sanity checks at report time.

These numbers may change. The app must compute live truth from SQLite using current tables and APIs. Do not hardcode report-time counts into UI or logic.

## 12. UI/UX System Rules

The intended UI system is Premium Monochrome Glass Command UI:

- Use white, warm white, gray, charcoal, and black as the base.
- Coral is reserved for primary or urgent action.
- Cyan is reserved for intelligence/focus highlights.
- Avoid colorful generic admin-dashboard styling.
- Avoid equal-size generic KPI grids when the page is decision-oriented.
- Prefer decision-first pages: one clear next action where possible.
- Use asymmetric layouts where content density differs.
- Use modals/drawers for detail; do not dump long reports on main surfaces.
- Avoid large raw markdown blocks, raw JSON, `[object Object]`, and long unstructured text panels.
- Use compact cards, chips, tabs, segmented controls, drawers, and explicit actions.

Visual QA requirement:

- Passing build is not enough.
- For UI work, use browser/Playwright screenshots where possible.
- Check at 1440x900, 1366x768, 1280x800, and mobile width.
- If build passes but UI is visually broken, create a fix phase before continuing.

## 13. AI and Safety Rules

- AI must be explicit and review-first.
- No AI on page load.
- No AI on every keystroke.
- No bulk AI regeneration unless explicitly designed and confirmed.
- AI output must never overwrite content silently.
- Generated content must pass the Content Quality Gate where applicable.
- Deterministic checks should run before AI review.
- AI quality review requires explicit confirmation.
- AI review must not rewrite, send, export, or create Google files automatically.
- User-facing generation buttons must show loading/error states.
- Google Cloud/Vertex reauth errors should be surfaced with a clear re-authenticate path, not raw confusing errors.

## 14. Content Quality Gate

Implemented in Phase 14B.

Supported content types:

- `p3_profile`
- `b3_profile`
- `lead_inofit`
- `company_inofit`
- `outreach_message`
- `suggested_reply`
- `follow_up_message`
- `captured_reply_summary`
- `meeting_brief`
- `meeting_summary`
- `proposal`
- `presentation_deck`
- `sales_artifact`
- `generic_note`

Supported entity types:

- `lead`
- `company`
- `meeting`
- `artifact`
- `communication_event`
- `system`

Statuses:

- `passed`
- `warning`
- `blocked`
- `not_checked`

Stored fields include content hash, score, issues, warnings, suggestions, blocked reasons, confidence, checked-by mode, timestamps, and metadata.

Deterministic validation catches empty content, raw JSON, `[object Object]`, unresolved placeholders, auto-send flags, unsupported pricing, unsupported contact information, false prior-relationship claims, unconfirmed meeting claims, aggressive tone, missing CTA, overlong channel messages, and sales-artifact risks.

AI review behavior:

- Requires `confirm: true`.
- Uses deterministic result as input.
- Stores review output.
- Does not rewrite the content.
- Does not approve/send/export automatically.

Approval behavior:

- Passed content can be saved as reviewed.
- Warning content can be approved with explicit warning override where integrated.
- Blocked content cannot be approved for send/export.
- Mark Sent and Gmail send require reviewed state where integrated.
- Historical content is not bulk-checked automatically.

## 15. Conversation & Outreach Lifecycle

Phase 14 behavior:

- Message draft: created from existing message or explicit generation.
- Review: user edits and saves reviewed draft.
- Replacement: replacing a draft keeps the previous version in timeline.
- Copy/manual send: LinkedIn and WhatsApp are copied manually; copying is logged.
- Mark sent: explicit confirmation required.
- Gmail: explicit confirmation required; sends only reviewed email drafts through backend.
- Reply capture: user manually records lead reply and channel.
- Suggested response: explicit AI draft based on captured reply and context.
- No-reply follow-up: explicit generation on available channel; no automatic send.
- Commercial handoff: meeting/proposal/presentation needed states create timeline events and next action only.
- Future-compatible event types include proposal, presentation, brand assets, transcript, summary, and post-meeting follow-up placeholders.
- Timeline truth: `communication_events` should be treated as the current source of truth for conversation state.

## 16. Roadmap Context and v2 Direction

Phase 51A established the BattleFields foundation documents. Phase 51B locked the repository-grounded architecture and data contract. Phase 51C implements the guarded additive Backend and SQLite foundation while preserving `communication_events`, `sales_artifacts`, `artifact_versions`, `artifact_exports`, `content_quality_checks`, Opportunities, legacy routes, and existing pages. It validates migration behavior twice on disposable in-memory SQLite and adds a dedicated automated test command.

Phase 51C-V implements safe real-legacy-copy validation tooling and regression tests. Corrective subphase 51C-VF adds exact first/second migration-record counts, before/after foreign-key baselines, and a narrow SHM coordination policy. The explicitly identified authoritative pre-51C database was opened read-only and backed up online; only the temporary copy was migrated twice and it was removed afterward. The result is `PASS_WITH_REVIEW_QUEUE`: 67 BattleFields, 216 open Mapping Issues, 25 review-required Stage seeds, zero duplicate/invalid identities, zero legacy digest mismatches, unchanged `opportunities.stage`, SQLite integrity `ok`, and zero introduced foreign-key violations. The 15 reported foreign-key violations are unchanged historical debt across `b3_analysis`, `inofit_offers_legacy`, and `p3_analysis`.

Phase 51D implements BattleFields Command Safety and Operational Integration with independently controlled local capabilities, typed actors, strong Mapping resolution, optimistic concurrency, immutable execution attempts, and allowlisted compatibility adapters. The implementation remains backend-only and preserves all current authority boundaries and legacy routes.

Phase 51E implements BattleFields Read Models and Operator Review Surface. It adds backend-only presentation projections and a responsive bilingual operator page for live summaries, BattleField inspection, Mapping Review, capability activation, Action Requests, attempts, and command audit. Mutations remain explicit and confirmation-driven; stale commands are not replayed automatically. No database migration, authoritative database write, real Mapping resolution, AI/provider call, external execution, automatic Stage change, or `opportunities.stage` synchronization occurred in the phase. The 15 pre-existing legacy foreign-key violations remain separate data-quality debt.

Phase 51F implements the BattleField Workspace Shell and Context Timeline. The new `battlefieldWorkspace` page state is separate from the `battlefields` operator route and opens only from an exact stored BattleField ID. A cohesive backend projection verifies the full identity and provides a bounded chronological Communication Event Timeline plus typed Meeting, Artifact, Content Quality, Mapping, Action Request, capability, and read-only Stage context. Synthetic browser QA covers long/empty timelines, long mixed-direction names, partial secondary context, invalid identity, desktop/mobile breakpoints, and Persian/English direction. No migration, authoritative data write, AI/provider call, external execution, automatic Stage change, Opportunity Stage synchronization, or legacy-route redirect occurs.

Phase 51G-A defines the Direct Customer Digital Transformation Offer Architecture as a documentation-only contract. It preserves the distinct Partner/Reseller and Investor/Strategic paths, retains current P3/B3/InoFit/Opportunity/BattleField/Artifact/Timeline/Content Quality authorities, chooses Company Transformation Map as a planning input rather than a replacement for Company InoFit, and requires Proposal to be upstream of one-thesis Outreach. It introduces no runtime implementation.

Phase 51G-B defines the exact documentation-only persistence and typed contracts for the Direct Customer architecture. It chooses immutable version records plus explicit current reviewed pointers, preserves existing Opportunity/InoFit/Artifact/Timeline/Content Quality authorities, forbids inference-driven adoption and historical backfill, seeds only the 12 approved Capability keys as a non-active draft library version, and defines future API, command-safety, provenance, migration-order, and disposable-fixture acceptance contracts. It introduces no runtime implementation.

Phase 51G-UI implements the chat-first BattleField shell and navigation convergence. It preserves exact-ID identity, `communication_events` Timeline authority, the separate BattleFields review route, legacy page-state compatibility, explicit confirmation for existing Communication operations, and a non-executing composer. It introduces no schema, AI generation, provider call, automatic Stage change, or external execution.

Phase 51H-A defines the documentation-only BattleField-Centric Product IA and Visual System v3. It locks BattleField Workspace, Today, Directory, Review Center, and Settings as canonical surfaces; treats Person/Company profiles as contextual overlays with direct-route compatibility; moves Intake into New BattleField/Composer capability; classifies current Dashboard and All Leads elements; and defines Warm Minimal Glass, semantic pastels, widget hierarchy, overlays, responsive behavior, RTL/LTR, accessibility, and staged route deprecation. It changes no runtime source, route, migration, schema, database, prompt, provider, AI behavior, or integration.

Phase 51H-B1 implements the bounded shell, navigation, and deterministic search convergence. Phase 51H-B2 implements Today as a typed, bounded, deterministic read-only projection and exact routing launchpad. Phase 51H-B3 implements the mixed People/Companies Directory presentation while preserving separate persistence authorities. The `dashboard`, `leads`, and `companies` compatibility keys remain; these convergence slices add no persistence authority, schema, implicit AI, Stage transition, or external action.

Phase 51H-C1 implements shared Person/Company Entity Context as typed, bounded, read-only backend projections and one responsive frontend container used by overlays and direct compatibility routes. Exact identity, existing data authorities, state restoration, keyboard isolation, mixed-direction content, and explicit no-execution behavior are preserved. No schema, migration, authoritative database write, AI/provider call, external execution, or route deletion occurs.

Phase 51H-C2 implements canonical New BattleField intake with a shared expanded/mobile overlay, Composer launch adapters, exact persisted identity selection, explicit new Opportunity creation, bounded duplicate review, JSON-backed draft resume, and a strongly confirmed atomic/idempotent commit. Existing Intake/Automation remains active for compatibility. No schema migration, implicit AI, automatic Stage change, provider call, external mutation, route deletion, or Digital Transformation runtime is added.

Phase 51G-BI subsequently implements and validates the approved additive Digital Transformation persistence foundation using disposable in-memory fixtures only. It creates no runtime API/UI/generation behavior and performs no historical adoption. The next bounded phase should be selected from the updated current status; Phase 51G-C remains the likely governed knowledge/runtime continuation and must not be combined with AI Composer or Decision Presentation.

The older roadmap below is preserved as historical context. Its Phase 15 through Phase 20 work has since been represented by archived quality reports and does not override the v2 roadmap:

Recommended next phases:

1. Phase 15 Validation / Meetings Workspace & Meeting Lifecycle Completion
   - Goal: verify current meeting lifecycle source, fix only necessary issues, and create the missing Phase 15 quality report.
   - Guardrails: no Google Calendar/Meet mutation without explicit confirmation; no transcript import without explicit user input; no AI summary on load.
   - Expected report: `docs/quality/18_meetings_workspace_report.md` or a clearly named Phase 15 report.
   - Acceptance: meeting queues, manual scheduling, Calendar/Meet scheduling, prep brief review, transcript import, summary draft/save, and post-meeting follow-up are safe and validated.
2. Phase 16 Proposal, Presentation & Export Studio
   - Goal: proposal/deck/export workspace using company/lead/opportunity context and content quality gate.
   - Guardrails: no Google Slides/Drive mutation without confirmation; no generated artifact is final until reviewed; brand assets must be explicit.
   - Expected report: `docs/quality/19_proposal_presentation_export_report.md`.
   - Acceptance: drafts are reviewable/editable, export-safe, and linked to timeline without raw JSON.
3. Phase 17 Settings, Sync Logs & Integration Health Center
   - Goal: modernize settings, sync logs, OAuth/ADC reauth visibility, Google health.
   - Guardrails: no secret exposure, no token printing, preserve Sheets `WebAdress`.
   - Expected report: `docs/quality/20_settings_integration_health_report.md`.
4. Phase 18 Ask InoLead, Global Search & Notification Center
   - Goal: assistant/search/notification layer over local CRM state.
   - Guardrails: actions require confirmation; AI cannot mutate records silently.
   - Expected report: `docs/quality/21_ask_inolead_search_notifications_report.md`.
5. Phase 19 Audit & Reprocessing UI
   - Goal: UI over Phase 9 audit/reprocessing backend and content quality history.
   - Guardrails: no bulk AI or destructive reprocessing without explicit selection and confirmation.
   - Expected report: `docs/quality/22_audit_reprocessing_ui_report.md`.
6. Phase 20 Final QA / Release Candidate
   - Goal: end-to-end validation, archive hygiene, source packaging rules, visual QA.
   - Guardrails: exclude runtime files and secrets; respect `.gitignore`.
   - Expected report: `docs/quality/23_release_candidate_report.md`.

## 17. How Codex Must Work From Now On

- Inspect current source first.
- Read this document and the latest `docs/quality/*.md` report before changing code.
- Make small phase-based changes.
- Never make broad rewrites without instruction.
- Preserve Google Sheets compatibility and `WebAdress`.
- Preserve SQLite data and legacy tables.
- Do not add behavior to `legacy-pages.tsx`.
- Run required commands: `npm run lint:structure`, `npm run typecheck`, `npm run check`, `npm run build`.
- Create or update a quality report.
- List changed files.
- List known risks and deferred items.
- Ask for screenshot/visual QA when UI is involved.
- If build passes but UI is visually broken, stop and create a fix phase before continuing.
- Do not inspect or expose `.env.local`.
- Do not include local/runtime files in future clean source archives.

## 18. Recommended New Chat Bootstrap Prompt

Copy/paste this into a new AI/Codex chat:

```text
We are continuing the local InoLead CRM project.

Use docs/INOLEAD_MASTER_PROJECT_CONTEXT.md as the source of truth. Do not assume memory from prior chats.

First inspect the current source code and the latest docs/quality/*.md report. Ask which phase was last completed if it is unclear, and request the latest quality report if one is missing.

Respect all non-negotiable rules:
- never rename WebAdress
- never reset/delete SQLite data
- additive/idempotent migrations only
- no AI on page load or every keystroke
- no auto-send
- LinkedIn/WhatsApp are copy-only
- Gmail and Google mutations require explicit confirmation
- no secrets/tokens exposed or inspected from .env.local
- no raw JSON or [object Object] in UI
- do not add behavior to legacy-pages.tsx
- run lint/typecheck/check/build
- create a quality report for every phase

Before implementing anything, confirm the current completed phase, read the current quality documentation entry points, and report any mismatches between the plan and actual source.
```

## 19. Source Archive Hygiene

Future clean source archives must not include local/runtime files. Respect `.gitignore` and exclude:

- `.env.local`, `.env`, `.env.*.local`
- SQLite files and WAL/SHM files
- `backend/data/`
- `backend/uploads/`
- `node_modules/`
- `dist/`, `frontend/dist/`, `backend/dist/`
- `.DS_Store`
- `__MACOSX/`
- `*.tsbuildinfo`
- coverage and other generated outputs

## 20. Verification Contract

For implementation phases, run:

```bash
npm run lint:structure
npm run typecheck
npm run check
npm run build
```

Documentation-only phases should still run these commands unless unavailable. If a command fails, report the exact failure and do not claim completion.
