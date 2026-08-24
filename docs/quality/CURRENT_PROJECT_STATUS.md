# InoLead Current Project Status

This file is the current operational documentation entry point for InoLead.

## Governed Lead Entry InoFit Adoption Foundation — Phase 51G-D2

Status: **PASS**.

- Exactly one backend route, `POST /api/digital-transformation/opportunities/:opportunityId/leads/:leadId/entry-inofit/adopt`, adopts explicit human-reviewed Lead Entry InoFit content under one-click confirmation. It performs no AI generation.
- Existing Company-and-Lead-scoped `inofit_offers` with `scope_type = 'lead_entry'` remains current authority and compatibility materialization; existing `inofit_offer_versions` remains immutable Version history. No schema or migration changed.
- Adoption requires the exact Opportunity, Lead, Company, and `opportunity_leads` relation without requiring or mutating `leads.primary_company_id`; the exact current reviewed `direct_customer` Strategy; the exact current governed Opportunity InoFit Version; exactly one usable current governed Proposal for that source Version; and usable persisted P3 evidence for the Lead.
- The complete Opportunity InoFit Map, selected Initiative, Strategy, Capability Library, Playbook, parent, pointer/CAS, materialization, and provenance chain is validated. The Proposal Artifact/Version, status, materialization, exact source Opportunity InoFit, included selected Initiative, and bounded human-reviewed thesis are also validated without inference or repair.
- A missing exact Lead Entry parent is created transactionally. A legacy unversioned exact parent adopts Version 1 without fabricated history. Governed parents append N+1, preserve immutable history, and CAS-switch the exact pointer and materialization atomically.
- A valid prior Lead Entry Version may originate from a different Opportunity for the same Lead and Company. Its historical provenance is validated against its own exact upstream chain; BattleField reads expose Lead Entry InoFit only when the current Version is sourced from that exact BattleField Opportunity.
- Backend-owned bounded provenance records the exact Opportunity InoFit and Proposal source, thesis snapshot, current relational chain, and a deterministic SHA-256 P3 fingerprint. Evidence is bounded and derived only from persisted P3 and governed upstream records; explicit adopted content comes only from the request.
- `battlefield_command_audit` is transaction-first. Exact replay remains valid after later authority changes, changed canonical input conflicts, stale CAS commits nothing, and injected failure proves full rollback.
- The generic Lead Entry writer preserves any governed parent or governed/corrupt Version history. Existing Lead update, Account Automation, and `/leads/:id/build-inofit` paths remain compatible but do not overwrite governed materialization or claim that governed adoption occurred; explicit adoption is required.
- BattleField Transformation context validates and returns only the exact current same-Opportunity Lead Entry Version. Planning DTOs remain unchanged. Corrupt exact-current lineage fails safely, and legitimate absence or a current Version sourced from another Opportunity returns no BattleField Lead Entry projection.
- A bounded corrective pass removed Lead-only latest selection from every exact Company-scoped active Lead Entry reader found in BattleField lifecycle, Sales Artifact, Meeting Lifecycle, Meeting Prep, and primary-Company Lead projection. Missing exact Lead+Company authority now returns null rather than another Company's or a null-Company value. Lead Audit already used exact primary-Company authority and was preserved.
- A disposable Company A/Company B fixture proves that a deliberately newer Company B Lead Entry cannot leak into Company A BattleField lifecycle or Transformation context. Added historical Opportunity/Map/Initiative/Strategy/Library/Playbook corruption fixtures and null-pointer/zero-CAS history prove zero repair.
- Disposable focused tests pass 26/26. All required Digital Transformation, BattleField, Intake, Entity Context, Directory, Today, IA, workspace, review, and chat regressions pass. All mandatory project checks pass.
- No authoritative SQLite database was opened or mutated. No frontend, schema, migration, provider/AI, Content Quality check, Communication Event, Action Request/attempt, BattleField, Opportunity Stage/status, export, send, or external mutation occurred.

Still not implemented: AI Lead Entry drafting, automatic adoption, Outreach generation/provenance, Decision Presentation, Transformation UI, Lead Entry Content Quality execution, or Timeline integration.

The next recommended bounded phase is a fresh architecture/source review for governed Outreach adoption/generation boundaries; it must remain downstream of explicit governed Proposal and Lead Entry authorities and must not introduce implicit AI or sending.

## Governed Transformation Proposal Artifact & Provenance Foundation — Phase 51G-D1

Status: **PASS**.

- Exactly one backend route, `POST /api/digital-transformation/opportunities/:opportunityId/proposals/adopt`, adopts explicit human-reviewed Proposal content under one-click confirmation. It performs no AI generation.
- Existing `sales_artifacts`, `artifact_versions`, `artifact_exports`, `artifact_version_transformation_provenance`, and `artifact_version_transformation_initiatives` remain the only Proposal, Version, export, and Transformation provenance authorities. No schema or migration changed.
- The command requires the exact current active governed Opportunity InoFit Version, valid parent pointer/CAS/materialization, current reviewed `direct_customer` Strategy with exact CAS, and exact Strategy equality between current authority and source InoFit.
- The exact source Map comes from Opportunity InoFit and may be reviewed or superseded. Draft/archived Maps are rejected. Company, Opportunity, Initiative, Map, Capability Library, Playbook, and Strategy corruption is rejected without repair.
- Included Initiative IDs are explicit, non-empty, and unique. The source selected Initiative is mandatory; every Initiative must be a candidate on the exact Map, and every additional Initiative requires immutable promotion to the same Opportunity.
- Create mode creates one exact Company-scoped Proposal Artifact and optionally accepts one fully valid exact BattleField without guessing or creation. Existing mode preserves Artifact identity/scope and uses exact pointer/status CAS.
- Legacy ungoverned Artifact history remains unchanged. D1 appends the first governed Version with the exact prior current Version as parent and does not fabricate historical provenance. Existing governed current Versions require exact equality between parent and current Version `content_json`, `markdown_content`, and `content_format`; drift is rejected without overwrite or repair.
- Every new Version receives exactly one Transformation provenance row and relational included-Initiative rows. The Artifact becomes `draft_ready`; quality resets to `not_checked` with a null latest check pointer.
- The single-current rule rejects a second current governed Proposal for the same Opportunity and current InoFit Version. Persisted ambiguity is a data-contract violation in both D1 and C1 planning.
- `battlefield_command_audit` is transaction-first. Exact replay remains valid after later Artifact, InoFit, Strategy, or Map changes; changed canonical content conflicts. Forced post-provenance failure proves complete rollback.
- Generic Artifact Version writers now reject manual content edits, outline/draft persistence, section regeneration, and rollback when any governed Transformation Proposal history exists. Null, unprovenanced, cross-Artifact, or provenance-mismatched current pointers cannot return to generic Versioning. Non-governed Artifact history remains compatible.
- Existing governed Proposal provenance fully validates its historical Opportunity InoFit parent and Version, including exact Opportunity scope, Company, Map, Strategy, Library, Playbook, non-null included selected Initiative, and null `source_opportunity_inofit_version_id`. Empty or over-bounded persisted thesis snapshots are rejected without fabrication.
- C1 planning immediately returns the exact adopted current Proposal Version. When Opportunity InoFit advances, the older Proposal remains historical but is no longer presented as current for the new InoFit.
- Disposable tests pass 32/32. Corrective corruption fixtures cover parent Markdown/JSON/format drift, null/unprovenanced/cross-Artifact/mismatched-provenance pointers, sourced historical Opportunity InoFit, and empty thesis; every rejection proves zero repair. All required Transformation, BattleField, Intake, Entity Context, Directory, Today, and IA regressions pass. All mandatory project checks pass.
- No authoritative SQLite database was opened or mutated. No frontend, provider/AI, Content Quality check, Communication Event, Action Request/attempt, BattleField, Opportunity Stage/status, export, send, or external mutation occurred.

Still not implemented: AI Proposal drafting, governed Lead Entry InoFit adoption, Outreach generation/provenance, Decision Presentation, Transformation UI, Proposal export automation, or Timeline integration.

The next recommended bounded phase is Phase 51G-D2 — Governed Lead Entry InoFit Adoption Foundation, beginning with a fresh source/contract review and remaining upstream of any Outreach implementation.

## Opportunity InoFit Adoption & Version Materialization — Phase 51G-C4

Status: **PASS**.

- Exactly one new backend route, `POST /api/digital-transformation/opportunities/:opportunityId/inofit/adopt`, adopts explicit human-reviewed content under one-click confirmation.
- Adoption requires one exact immutable Promotion, exact Opportunity/Company/Initiative/Map chain, a reviewed or superseded source Map, exact Library/Playbook references, and the current reviewed `direct_customer` Strategy with CAS.
- Existing `inofit_offers` remains current scoped authority and compatibility materialization; `inofit_offer_versions` is immutable history. Every adoption appends one Version, preserves its exact parent Version, switches the pointer, copies offer/confidence, and increments `version_row_version` once.
- Parent state is now an enforced authority invariant: `current_version_id = NULL` is valid only with `version_row_version = 0`; a governed non-null current pointer requires a positive `version_row_version`. The counter remains optimistic-concurrency state and is not equated with `version_number`.
- New parents and legacy unversioned parents both adopt Version 1. Legacy text is not fabricated as history. Existing governed parents append Version 2+ without modifying older Versions.
- Before append, an existing governed current Version receives full exact parent, Opportunity, Company Map/lifecycle, Initiative, Strategy, Capability Library, Playbook, opportunity-scope source-Version, and parent-materialization validation. Corrupted history is rejected and never repaired through pointer movement.
- Bounded Evidence snapshots come only from the exact Initiative's stored Claim/Evidence snapshots. Backend-owned provenance records exact Promotion, source/current Strategy, Map, Initiative, Library, Playbook, and command source.
- The immutable Promotion's stored historical Strategy Version is validated against the exact Opportunity before it can enter new Version provenance.
- Transaction-first idempotency replays before current-state validation, including after later pointer, Strategy, or Map changes. Forced post-Version failure proves complete rollback.
- Legacy Opportunity InoFit upsert preserves governed parent materialization and returns `governedCurrentPreserved`; Account Automation and staged Lead persistence report `pending_confirmation` and do not claim an overwrite.
- C1 planning immediately exposes the exact adopted Version/Initiative/Map and retains the historical Map after supersession while rejecting persisted scope/materialization drift.
- Disposable behavioral tests cover pointer/CAS, cross-parent, cross-Opportunity, Initiative/Map, Strategy, Library/Playbook, source-Version, and Promotion historical-Strategy corruption. C1 and C4 agree on governed-current authority validity, and every rejection proves zero Version append, pointer/CAS movement, audit insertion, or silent repair.
- No schema/migration or authoritative SQLite mutation occurred. No frontend, AI/provider, Action Request/attempt, Communication Event, BattleField, Opportunity Stage/status change, Proposal, Outreach, or external mutation occurred.

Still not implemented: AI Opportunity InoFit drafting, Company/Lead Entry governed Version adoption, Proposal/Outreach generation and provenance runtime, Transformation UI, and Decision Presentation. Phase 51G-C remains incomplete.

The next phase must be chosen after a fresh source and architecture review; C4 does not invent a numbering-only continuation.

## Explicit Initiative Promotion & Governed Adoption Foundation — Phase 51G-C3

Status: **PASS**.

- Exactly one new backend mutation route, `POST /api/digital-transformation/initiatives/:initiativeId/promote`, implements explicit strong-confirmed Initiative promotion.
- Promotion requires an exact candidate Initiative on the Company's exact current reviewed Map, exact Map aggregate CAS, no prior immutable promotion, and exact Company equality.
- Existing-Opportunity mode requires the exact Opportunity and unchanged status plus its exact current reviewed `direct_customer` Strategy authority; it changes no Opportunity fields.
- Create mode explicitly creates one normal same-Company Opportunity with `discovery` / `open`, reviewed Strategy Version 1 `direct_customer` from `explicit_promotion_creation`, and Strategy authority row version 1 as declared deterministic consequences of the same strong confirmation.
- Optional Lead linking uses one exact existing Lead and `opportunity_leads`, preserves `leads.primary_company_id`, and rejects stale or differing existing relations rather than overwriting them.
- Existing `transformation_initiative_opportunity_links` stores immutable provenance and existing `battlefield_command_audit` remains idempotency authority. Audit lookup is transaction-first; exact replay remains valid after later state changes.
- Disposable tests prove complete rollback after create-mode Opportunity, Strategy, authority, and Lead-link work, with no orphan promotion or audit.
- No schema/migration or authoritative SQLite mutation occurred. No BattleField, Communication Event, Action Request/attempt, InoFit Version, frontend, AI/provider call, external mutation, or existing Opportunity Stage/status/title change occurred.

Still not implemented: Opportunity InoFit adoption/materialization, Company or Lead Entry InoFit version adoption, Proposal/Outreach provenance or generation, AI drafting, Transformation UI, and Decision Presentation. Phase 51G-C remains incomplete as a whole.

The next recommended phase is Phase 51G-C4 — Opportunity InoFit Adoption & Version Materialization.

## Governed Transformation Review & Publication Commands — Phase 51G-C2

Status: **PASS**.

- Exactly eight backend POST commands now implement explicit Commercial Strategy review, Industry Classification review, Capability publish/deprecate, Playbook publish/deprecate, deterministic Transformation Map review, and Map archive.
- Strategy and Classification changes append immutable reviewed versions, CAS-switch their exact current pointers, increment authority `row_version` once, preserve reviewed `unknown`, and retain legacy Opportunity Stage and `companies.industry` unchanged.
- Capability and Playbook publication/deprecation require strong confirmation, exact active replacement identity, typed persisted content, exact Industry/Library scope, and preserve all historical definitions and references.
- Map review requires one-click confirmation and exact Company, aggregate, draft, Classification, Playbook, Library, Initiative, Claim, and Evidence scope. It uses existing `content_quality_checks` with `passed`, `warning`, or `blocked`; no Boolean quality authority was introduced.
- Blocked Map review records exactly one blocked quality check and one `MAP_REVIEW_BLOCKED` command audit atomically while preserving the draft, prior reviewed Map, and current pointer. Replay adds no second record.
- Successful Map review records quality, supersedes the exact prior current Map, reviews the exact draft, and CAS-switches the aggregate pointer atomically. Archive allows only exact draft or superseded versions and never guesses or moves the current pointer.
- Every command uses the existing actor contract, exact confirmation, expected-state CAS, stable canonical idempotency, deterministic receipts, and `battlefield_command_audit` in one local transaction.
- The final corrective pass rechecks idempotency as the first authoritative operation inside every command transaction, before current-state validation. Replay remains deterministic after later authority/lifecycle changes, including blocked Map replay with no duplicate Quality or audit.
- Capability and Playbook publication validation now shares the mutation transaction. Map Quality explicitly blocks cross-Map or missing Claim-to-Initiative relations and broken existing Initiative Capability links, including missing Capability Definitions. Invalid path IDs return `400 INVALID_IDENTIFIER`.
- No schema/migration or authoritative SQLite mutation occurred. No Action Request, attempt, Communication Event, fake BattleField, Opportunity Stage, BattleField lifecycle, frontend, AI/provider, or external integration changed.

Still not implemented: Initiative promotion, Opportunity creation from Initiative, InoFit adoption/materialization, Proposal generation, Outreach generation, AI drafting, Transformation UI, and Decision Presentation. Phase 51G-C is not complete as a whole.

The next recommended phase is Phase 51G-C3 — Explicit Initiative Promotion & Governed Adoption Foundation.

## Governed Transformation Typed Read Runtime — Phase 51G-C1

Status: **PASS**.

- A backend-only, supplied-database read store, typed domain/presentation models, deterministic service, and exactly 12 approved GET routes now project the governed Digital Transformation authorities.
- Capability, Industry, reviewed Classification, Playbook, Strategy, Map, Initiative, Claim/Evidence, planning, and exact BattleField context reads use existing authorities only.
- Persistence JSON is parsed and type-validated in the backend. Raw `*_json`, provenance/provider/actor payloads, malformed source content, and `[object Object]` are not API output.
- Exact Company, Opportunity, Map, current pointer, InoFit, Proposal provenance, and BattleField identity scoping is enforced. There is no first/latest/title/free-text inference.
- Reviewed Industry identity always comes from `industry_taxonomy`, not the Classification Version row; reviewed null Industry remains distinct and valid.
- Initiative arbitrary confidence persistence is not public API. Only Map confidence uses the approved bounded label/factors presentation.
- BattleField context validates all five exact identity conditions: Lead exists, Company exists, Opportunity exists, Opportunity belongs to Company, and `opportunity_leads` contains the exact relation.
- Current Opportunity InoFit reads retain their exact immutable Map and Initiative provenance, including a superseded historical Map after the Company current Map advances; impossible cross-scope chains fail safely.
- Legitimate authority absence is typed 200 state; reviewed `unknown` is preserved; missing exact entities are 404; corrupted authoritative contracts are sanitized 500 errors.
- List pagination defaults to 20 and is capped at 50 with deterministic ID tie-breakers.
- Disposable tests prove zero database mutation, zero Communication Event/Action Request creation, no Stage/lifecycle write, and no AI/provider dependency. A real read-only smoke confirmed draft Capability v1, no active version, and empty governed runtime authorities.
- No migration, schema, authoritative SQLite, frontend, AI/provider, Proposal/Outreach, Initiative promotion, InoFit adoption, Decision Presentation, `WebAdress`, or legacy compatibility behavior changed.

Not implemented: governance mutation commands, AI generation, Transformation UI, Proposal/Outreach integration, Initiative promotion, and Decision Presentation. Phase 51G-C is not complete as a whole.

The next recommended phase is Phase 51G-C2 — Governed Transformation Review & Publication Commands.

## Authoritative Corrective Apply and Startup Registration — Phase 51G-BI-R2

Status: **PASS_WITH_PREEXISTING_FK_DEBT**.

- The human operator explicitly ran the guarded authoritative command. It returned `applied: true`, authoritative mutation count 1, original marker 1, corrective marker 1, successful rehearsal and post-apply audit, preserved authority/non-semantic digests, exactly 36 approved semantic deltas, and 12/12 exact semantic matches.
- The SQLite online recovery backup was created outside the repository and removed only after complete verification.
- Two independent Step-2 read-only authoritative audits returned `PASS_WITH_PREEXISTING_FK_DEBT`. All 20 tables and required relation enforcement are present; runtime Digital Transformation rows are zero; InoFit current-pointer and CAS violations are zero; SQLite integrity is `ok`.
- The Step-2 invocation took the verified `ALREADY_APPLIED` path with `applied: false` and authoritative mutation count zero.
- Corrective migration `2026-08-13-digital-transformation-data-foundation-corrective-v1` is registered exactly once immediately after original migration `2026-08-08-digital-transformation-data-foundation-v1`. Disposable registration tests cover current already-applied, fresh corrected, old-applied, and unsafe refusal behavior.
- The original issued migration and corrective migration semantics remain unchanged. Future repairs to applied databases must use a new guarded additive migration ID, never edits to an already-issued migration.
- Historical FK debt remains exactly 15: five each in `b3_analysis`, `inofit_offers_legacy`, and `p3_analysis`. BI-related and newly introduced FK debt remain zero.
- The original BI-PA audit remains historically `FAIL`; R2 remediation supersedes its operational block without rewriting that result. The pre-original-application preservation proof remains unavailable because the marker predated BI-V.
- Normal startup is **APPROVED**. Phase 51G-C is **UNBLOCKED**, but not implemented.

The next recommended bounded phase is Phase 51G-C — Governed Transformation Intelligence Runtime Foundation, beginning with a fresh source and command-safety review.

## Corrective Remediation Real-Copy Validation — Phase 51G-BI-R1

Phase 51G-BI-R1 status is **PASS — READY_FOR_AUTHORITATIVE_APPLY**.

- New migration ID: `2026-08-13-digital-transformation-data-foundation-corrective-v1`.
- Original migration `2026-08-08-digital-transformation-data-foundation-v1` is frozen and unchanged.
- The corrective migration is **not registered in normal startup** and was **not applied to the authoritative database**.
- It uses additive indexes and exact named compatibility triggers instead of rebuilding tables. It deletes no row and changes only the three approved semantic arrays on the exact 12 migration-owned Capability definitions when all are empty.
- Non-empty divergent semantic content and any runtime-owned Digital Transformation data cause atomic review-required refusal.
- Review-first Strategy guards prevent omitted old-schema defaults from silently creating reviewed authority and require exact reviewed Strategy Version ownership before a current pointer may be stored.
- Old-applied and fresh-corrected disposable fixtures, mismatch guards, rollback, and second-run no-op tests pass.
- Real online-backup COPY validation returned `PASS_WITH_PREEXISTING_FK_DEBT` after both runs. All authority digests matched; 36 approved semantic deltas occurred; no other Capability field changed; zero prohibited backfill and legacy-compatible InoFit pointers/CAS remained; integrity was `ok` twice.
- FK debt remained exactly 15 before, after first, and after second runs: five each in `b3_analysis`, `inofit_offers_legacy`, and `p3_analysis`. Newly introduced debt was zero.
- The disposable copy was removed. Source main hash/size/mtime and WAL were unchanged; an existing SHM coordination sidecar changed under the narrow approved warning-only policy.
- No frontend, route, AI/provider, external integration, Stage, Content Quality, `WebAdress`, or compatibility behavior changed. AWS Bedrock remains reserved/pending.

At R1 completion, the authoritative BI-PA state still remained **FAIL**, normal startup was not approved, and Phase 51G-C was blocked pending R2. The finalized R2 section above now supersedes that operational block while preserving this historical R1 status.

## Digital Transformation Post-Application Read-Only Audit — Phase 51G-BI-PA

Phase 51G-BI-PA is complete as a read-only audit implementation, but the authoritative database audit result is **FAIL**.

- The authoritative database was opened only through the explicit source argument in read-only, file-must-exist, `query_only`, foreign-key-enabled mode. The application was not started and no migration function was called.
- Migration marker `2026-08-08-digital-transformation-data-foundation-v1` exists exactly once. All 20 BI tables and both InoFit extension columns are present.
- The applied database is missing three corrected structural contracts: Strategy Version–Opportunity exact relation, Map Version–Capability Library exact relation, and same-Company Initiative promotion relation.
- The deterministic Capability seed has one draft version, zero active versions, 12 exact keys, and structurally valid JSON, but the semantic arrays are empty for all 12 definitions; the corrected non-empty semantic seed is therefore not present.
- All 18 prohibited migration-time backfill tables are empty. All 271 existing InoFit rows retain null current-version pointers and zero version CAS values.
- Current-authority sanity aggregates are zero and `PRAGMA integrity_check` is `ok`.
- Foreign-key debt totals 15: `b3_analysis` 5, `inofit_offers_legacy` 5, and `p3_analysis` 5. No violation involves a BI table or BI-added relation.
- No SQLite schema or data, runtime behavior, provider route, external integration, Stage authority, Content Quality authority, `WebAdress`, or legacy route was changed. AWS Bedrock remains reserved/pending.
- Phase 51G-BI-V remains precondition-blocked because the authoritative database already carried the migration marker; it must not be rewritten as PASS.

The pre-application preservation proof is unavailable because the authoritative database already carried the BI migration marker before Phase 51G-BI-V began.

At the time of this audit, normal application startup was not approved and corrective remediation plus a repeat audit were required before Phase 51G-C. Finalized R2 now supersedes that operational block without changing BI-PA's historical `FAIL` result.

## Digital Transformation Additive Data Foundation — Phase 51G-BI

Phase 51G-BI implements the approved Phase 51G-B persistence contract through migration `2026-08-08-digital-transformation-data-foundation-v1`.

- The migration is registered after the current notification-state migration and is guarded, additive, transactional, idempotent, second-run safe, and no-backfill.
- It creates versioned Opportunity Commercial Strategy, Capability Library, Industry taxonomy and reviewed classification, Industry Playbooks, Company Transformation Maps, Initiatives, typed Claims/Evidence links, explicit Initiative promotion provenance, InoFit versions, Artifact Version provenance, and Communication Event provenance.
- Existing Company, Opportunity, Lead-to-Opportunity, BattleField, Timeline, Artifact, Evidence, InoFit, and Content Quality authorities remain unchanged. No parallel Opportunity, Proposal, Timeline, Evidence, Company, Decision Presentation, or quality authority was introduced.
- The only deterministic seed is Capability Library version 1 in `draft` with exactly 12 approved stable Capability keys. Zero active Capability versions, Industries, Playbooks, Strategies, classifications, Maps, Initiatives, promotion links, InoFit versions, or Artifact/Event provenance are seeded.
- Existing InoFit rows receive nullable `current_version_id` and CAS `version_row_version` fields but are not rewritten or fabricated into version history.
- Disposable in-memory current-schema fixtures prove first/second execution, one migration marker, identical seed IDs/counts, unchanged selected-field legacy fingerprints, unchanged `companies.industry`, Opportunities, `opportunity_leads`, BattleFields, InoFit materialization, Artifacts, Communication Events, and Content Quality, plus clean foreign keys and transactional failure rollback.
- No authoritative runtime SQLite database was opened, copied, or migrated. No frontend, route, AI/provider, prompt, external integration, Stage, `WebAdress`, or legacy-page behavior changed. AWS Bedrock remains reserved/pending.

Phase 51G-BI establishes persistence capability only. It does not implement Digital Transformation generation, governance commands, runtime repositories/routes, UI, Proposal/Outreach behavior, AI Composer, or Decision Presentation. The recommended next bounded phase is Phase 51G-C — governed Transformation Intelligence/runtime contracts over these authorities, beginning with a fresh source and command-safety review and preserving explicit generation/review boundaries.

## New BattleField Intake Overlay & Composer Adapters — Phase 51H-C2

Phase 51H-C2 implements the canonical, responsive New BattleField flow while preserving the existing `automation` compatibility page and reviewed Intake pipeline.

- Shell and Directory `+ New BattleField` actions now open one shared expanded workspace overlay; the BattleField Composer `+` opens a bounded launcher for New BattleField, one PDF, multiple PDFs, Existing Lead, Manual Person, and saved Intake drafts.
- The flow requires an exact Lead, Company, and existing persisted Opportunity or an explicitly reviewed new Opportunity. It never selects a first/latest/title-matched Opportunity. An exact existing Triple reuses its BattleField; a different Opportunity creates a different BattleField.
- Final creation is a strong-confirmation, transactional, idempotent local command. Manual Person, minimal Company, new Opportunity, missing `opportunity_leads` link, and BattleField create/reuse occur in one transaction. Retry with the same reviewed payload returns the exact prior result.
- Selecting a BattleField Company does not change an existing Lead's `primary_company_id`. Duplicate People are bounded candidates and require explicit separate-record review; a normalized Company duplicate must be selected rather than silently recreated.
- PDF selection and duplicate checking do not run AI. Single-PDF analysis requires an explicit Analyze action. Existing batch processing retains its explicit upload/start/per-item review/apply boundaries and may continue from an applied exact Lead.
- Intake draft snapshots reuse `automation_runs` JSON-backed draft persistence without storing browser `File` objects. Resuming restores state and runs no AI or mutation.
- The overlay uses shared focus containment, background isolation, body-scroll lock, focus restoration, Escape close, unsaved-change protection, desktop expanded layout, and mobile full-screen behavior. Opening it closes Entity Context first and leaves the underlying Directory or BattleField mounted.
- No schema or migration was added. No provider routing, Stage authority, Content Quality authority, external integration, `WebAdress`, or legacy route was changed. AWS Bedrock remains reserved/pending.

Phase 51H-C2 stops before AI Composer, Decision Presentation execution, or Digital Transformation runtime. The next phase must be chosen through a sequencing review among the already approved Phase 51G-BI, explicit AI Composer, and Decision Presentation tracks; C2 does not select one automatically.

## Shared Person & Company Context — Phase 51H-C1

Phase 51H-C1 implements one shared, typed, bounded, read-only Entity Context architecture for People and Companies.

- New `GET /api/entity-context/person/:id` and `GET /api/entity-context/company/:id` contracts project existing authorities without introducing a generic entity table or a second Timeline, Artifact, evidence, or quality authority.
- Person authority remains `leads`; primary Company identity comes only from `leads.primary_company_id`. Company authority remains `companies`; `companies.industry` is explicitly presented as legacy CRM free text, not reviewed classification.
- Communication summaries use only exact persisted BattleFields and `communication_events`. Related engagement actions carry exact stored BattleField IDs; zero and multiple mappings remain truthful and no first/latest selection is inferred.
- Opportunities, Artifacts/Versions, Content Quality, P3, B3, InoFit, evidence, Mapping/audit quality, and relationship context remain bounded projections of their existing sources. Content Quality remains non-Boolean.
- The same responsive Context implementation renders as a desktop right Drawer, expanded workspace overlay, mobile full-screen surface, and direct `profile` / `companyProfile` compatibility page. Person-to-Company and Company-to-Person traversal stays in one bounded local stack.
- Directory search/filter state and BattleField identity, Timeline position, safe local composer draft, and focus origin are preserved when Context opens and closes. Engagement controls remain in the exact BattleField, not in Entity Context.
- The former Lead Profile and Company Profile source files remain preserved for compatibility history but are no longer rendered as canonical or direct-route bodies. No route was deleted or redirected.
- Loading, traversing, expanding, searching within source-backed sections, and opening Context perform no AI/provider call, enrichment, draft generation, mutation, Stage transition, Timeline write, Opportunity update, or external action.
- No schema, migration, SQLite data, provider routing, Content Quality authority, external integration, or `WebAdress` changed. AWS Bedrock remains reserved/pending, and `.env.local` was not inspected.

The recommended next product phase is Phase 51H-C2 — New BattleField/Intake Overlay and Composer `+` Adapters. It must begin with a fresh source review and preserve the existing reviewed Intake pipeline, exact identity and duplicate checks, resumable drafts, explicit AI execution, and `automation` compatibility route. Digital Transformation persistence and explicit AI Composer/Decision Presentation execution remain separate tracks.

## Unified Directory Typed Projection & UI — Phase 51H-B3

Phase 51H-B3 replaces the canonical `leads` presentation with a compact mixed People + Companies Directory backed by the dedicated read-only `GET /api/directory` contract.

- Leads and Companies remain separate persistence authorities. The mixed result is one deterministic presentation union with bounded pagination of at most 50 rows; no generic entity model, schema, migration, index, backfill, or SQLite mutation was added.
- A Person's primary Company is displayed only from explicit `leads.primary_company_id`. Legacy `leads.company` text is not used to infer identity. Company `industry` is labeled and typed as legacy CRM free text, not reviewed classification.
- Search and sorting are deterministic. Empty queries use latest exact BattleField communication activity, null-last, then label, kind, and ID. Queries prioritize exact label and label prefix before other matching fields, then the same activity and stable tie-breakers.
- Related BattleFields use only persisted IDs. Up to three exact identities are presented while total and active counts remain truthful; active means the stored `closed_at` marker is empty. No first/latest BattleField selection exists.
- Intelligence is availability-only: P3 for People and Company B3/InoFit for Companies. No report prose is parsed, clipped, ranked, or presented as structured intelligence.
- Data Quality comes from exact open Review Center audit or Mapping records. Missing optional review sources return `unknown` plus an availability warning rather than an inferred substitute.
- `leads` is the canonical Directory page-state key. The preserved `companies` compatibility key opens the same Directory in Companies mode. Person and Company profiles retain `profile` and `companyProfile`; exact BattleFields open the existing workspace; review references open Review Center; New BattleField uses the existing reviewed Intake/Automation handoff.
- Loading, searching, filtering, paging, and opening Directory perform no AI/provider call, mutation, Stage transition, Opportunity write, external action, enrichment, or draft generation. The old All Leads and Companies source files remain preserved but are no longer rendered as the canonical Directory body.
- AWS Bedrock remains reserved/pending. `frontend/src/pages/legacy-pages.tsx`, `WebAdress`, Content Quality authority, Timeline authority, and all provider and confirmation rules remain unchanged.

The recommended next product phase is Phase 51H-C, scoped only after a fresh architecture review of shared Entity Context and Intake-in-BattleField boundaries. Digital Transformation persistence and AI Composer remain separate tracks and must not be folded into that phase implicitly.

## Today Exact-BattleField Read Model & Routing — Phase 51H-B2

Phase 51H-B2 implements the canonical Today action surface behind the preserved `dashboard` page-state key.

- `GET /api/today` returns a typed, bounded, deterministic, read-only presentation with Needs Attention, Upcoming, and Review sections plus availability warnings for partial secondary-source failures.
- Implemented categories are inbound replies requiring response, deterministic follow-ups due after the stored latest outbound event, meeting preparation, Artifact review, blocked Content Quality, failed local Action Requests, Mapping review, data quality, and stored upcoming meeting commitments. Stalled BattleFields are explicitly deferred because no approved deterministic inactivity rule exists.
- Every engagement item joins through an exact persisted BattleField and routes with its exact ID. Mapping and data-quality items without an exact BattleField route to Review Center with the exact stored issue/finding reference. No first/latest, Lead-only, Company-only, title, or Opportunity-name inference is used.
- Optional Timeline/event, Meeting, Artifact, and Action Request focus is source-backed. When a source is outside the currently loaded Timeline page, the exact BattleField still opens and the UI states that focus is unavailable instead of pretending it occurred.
- The first item under documented urgency/time/stable-ID ordering becomes the deterministic hero. Today adds no score, task table, queue authority, AI ranking, or automatic generation.
- The former Dashboard reporting body, KPI strips, revenue/funnel/map panels, AI Workforce, Automation Coverage, and generic Trust presentation are not rendered in canonical Today. Existing source and compatibility routes remain preserved.
- Loading or refreshing Today performs no mutation, retry, Mapping resolution, Stage transition, Opportunity Stage synchronization, communication event creation, or external action. Content Quality remains the non-Boolean `passed` / `warning` / `blocked` / `not_checked` authority.
- Responsive synthetic browser QA passed at 1440×900, 1366×768, 1280×800, 1024×768, and 390×844 in English/LTR and Persian/RTL. Exact BattleField/event and Mapping Review routing, empty and partial states, keyboard/touch sizing, no overflow, and an empty warning/error console were verified.
- No schema, migration, SQLite data, provider route, AI execution, external mutation, Directory implementation, Entity Context implementation, Intake refactor, or Digital Transformation persistence was introduced. `legacy-pages.tsx`, `WebAdress`, and AWS reserved/pending status remain unchanged.

The recommended next product phase is Phase 51H-B3 — Unified Directory Typed Projection & UI. It must preserve separate Lead and Company authorities, exact BattleField handoff, bounded deterministic queries, compatibility routes, and the same no-implicit-execution rules. Do not begin Phase 51H-C, Digital Transformation persistence, or AI Composer work as part of B3.

## Application Shell, Navigation & Search Convergence — Phase 51H-B1

Phase 51H-B1 is the first bounded runtime subphase of the Product IA v3 convergence.

- BattleField History is now the dominant sidebar region. The fixed utility zone is labeled Today, Directory, Review Center, and Settings; `+ New BattleField` retains its safe handoff to the existing reviewed Intake flow.
- Global Search remains deterministic and now presents canonical BattleFields, People, Companies, and existing Opportunities before preserved compatibility result groups. Exact BattleField results use the persisted BattleField ID. Opportunity results never choose first/latest: one exact BattleField may open directly; zero or multiple mappings route to Review Center.
- Warm Minimal Glass foundation tokens, semantic pastel roles, opaque-by-default widget roles, controlled glass fallbacks, high-contrast fallback, overlay focus containment, background isolation, Escape close, and focus restoration are implemented.
- Existing page-state routes and page implementations remain rendered. `dashboard`, `leads`, and `battlefields` are compatibility keys carrying the canonical shell labels Today, Directory, and Review Center.
- This phase does **not** claim that the current Dashboard body is the target Today experience or that All Leads is the target mixed Directory. Phase 51H-B2 remains responsible for the typed exact-BattleField Today read model and action surface; Phase 51H-B3 remains responsible for the typed People/Companies Directory projection and UI.
- No schema, migration, SQLite data, persistence authority, Timeline authority, Opportunity write, lifecycle transition, AI execution, provider call, external mutation, or legacy route deletion was introduced. `frontend/src/pages/legacy-pages.tsx`, `WebAdress`, and provider routing remain unchanged.
- Responsive/manual browser QA covered 1440×900, 1366×768, 1280×800, and 390×844, English/LTR and Persian/RTL, deterministic search, exact BattleField handoff, mobile History, and overlay keyboard behavior with no browser console warning/error.
- AWS Bedrock remains reserved/pending. All existing safety, confirmation, Content Quality, compatibility, and data-authority rules continue.

The recommended next product phase is Phase 51H-B2 — Today exact-BattleField read model and routing. Phase 51H-B3 follows for Unified Directory typed projection/UI. Neither should be combined with Entity Context, Intake convergence, Digital Transformation persistence, or AI Composer work.

## BattleField-Centric Product IA & Visual System v3 — Phase 51H-A

Phase 51H-A completes architecture and documentation only.

- The approved target canonical surfaces are BattleField Workspace, Today, Directory, Review Center, and Settings, plus contextual Person/Company and New BattleField/Intake overlays.
- Dashboard is targeted to become Today, an exact-BattleField action launchpad rather than a reporting dashboard. Current Dashboard runtime remains unchanged.
- All Leads and Companies converge only in the Directory presentation layer. `leads` and `companies` remain separate data authorities; no generic entity model is approved.
- Lead Profile and Company Profile become target Context surfaces. Existing direct routes remain active compatibility surfaces.
- Lead Intake becomes a New BattleField/Composer capability. Existing PDF, batch, manual/existing Lead, draft/resume, explicit AI, review, and duplicate-safety behavior remains in its current page until later convergence.
- BattleFields Review and Audit/Data Quality converge conceptually into Review Center. The current `battlefields` and `audit` surfaces remain unchanged.
- Current BattleField Workspace exact-ID, `communication_events` Timeline authority, non-executing Composer, Context Drawer, confirmation, and legacy compatibility behavior is preserved.
- Visual System v3 is Warm Minimal Glass + Widget Intelligence + Editorial Typography + semantic pastel accents. No CSS, component, or runtime style was changed.
- No runtime route, frontend/backend source, schema, migration, SQLite data, prompt, provider, AI execution, external mutation, or integration changed. `.env.local` was not inspected and `WebAdress` remains unchanged.
- AWS Bedrock remains reserved/pending. All existing safety, provider, Content Quality, data-authority, and compatibility rules continue.

The recommended next product phase is 51H-B — Application Shell + Today + Directory Convergence, implemented in small reviewable subphases. Phase 51H-C follows for shared Entity Context and Intake-in-BattleField. Phase 51G-BI remains a separate approved Digital Transformation backend-data track.

## Digital Transformation Persistence & Typed Contracts — Phase 51G-B

Phase 51G-B completes the documentation-only persistence and typed-contract design for the Direct Customer Digital Transformation architecture.

- Commercial Strategy is locked as a strict versioned extension of the existing Opportunity. Persisted reviewed values are `unknown`, `direct_customer`, `partner_reseller`, `investor`, and `strategic_relationship`; `legacy_general_offer` is presentation-only compatibility state.
- Capability Library, Industry taxonomy, reviewed Company classification, Industry Playbooks, Company Transformation Maps, Initiatives, typed Claims/Evidence links, explicit Initiative promotion, InoFit versions, Artifact Version provenance, and Communication Event provenance have exact conceptual authority and lifecycle contracts.
- Existing `opportunities`, `opportunity_leads`, `inofit_offers`, `sales_artifacts`, `artifact_versions`, `communication_events`, `source_evidence`, and `content_quality_checks` remain their current authorities. No parallel Opportunity, Proposal, Outreach, Timeline, Company, Evidence, or Content Quality authority is approved.
- The future migration is guarded, additive, idempotent, no-backfill, and fixture-first. It seeds only the 12 approved Capability keys as one draft, non-active library version; it seeds no Industries or Playbooks and adopts no historical record automatically.
- Typed read/mutation contracts, proportional confirmation, optimistic concurrency, idempotency, error semantics, archive behavior, foreign-key policy, and validation fixtures are locked. Strong confirmation is required for Initiative promotion and governed knowledge publication.
- This phase changes documentation only. It implements no schema, migration registration, runtime route, UI, AI prompt or execution, provider call, data read/write, external mutation, Stage change, or legacy-route behavior.
- AWS Bedrock remains reserved/pending. All current safety, provider, confirmation, Content Quality, `WebAdress`, local-data, and compatibility rules continue.

The next recommended phase is Phase 51G-BI — Digital Transformation Additive Migration Implementation. It must re-inspect the migration registry, implement only this approved contract with disposable in-memory/current-schema fixtures, run first/second execution and invariant tests, and avoid AI generation, UI work, Outreach behavior changes, or authoritative SQLite access.

## BattleFields Chat-First Workspace — Phase 51G-UI

Phase 51G-UI implements the chat-first BattleField workspace and navigation convergence without changing schema or authority boundaries.

- The workspace still opens only from an exact stored BattleField ID. The selected ID is persisted for refresh; no Lead-only, Company-only, title-based, first, or latest inference is used.
- The primary surface is now a compact header, unified chronological message-and-operational Timeline, disabled AI composer shell, and on-demand Context Drawer. There is no permanent right context rail.
- New read-only `/api/battlefields-workspace-history` data powers pinned and recent History, deterministic search, Stage/due/needs-action indicators, and actual persisted Communication activity ordering.
- The global sidebar now has fixed System, dynamic BattleField History, and fixed bottom zones. Conversations, Meetings, and Proposals are no longer primary navigation items, but their page-state routes and pages remain available for compatibility.
- `battlefields` remains the separate operator/review surface. `battlefieldWorkspace` remains the selected operational workspace.
- `communication_events` remains Timeline authority. Existing copy/manual Mark as Sent, reply capture, and Gmail Review & Send operations are reused with their existing explicit review and confirmation boundaries.
- Typing, opening a BattleField, searching History, opening Context, changing language, viewing Timeline events, and focusing the composer through Ask InoLead run no AI. The composer Send control is visibly disabled until a later explicit AI phase.
- Meeting, Artifact, Stage suggestion, Action Request, Mapping, related-BattleField, and Content Quality context is read through existing authorities. Content Quality remains `passed`, `warning`, `blocked`, or `not_checked`.
- Synthetic browser QA covered desktop and requested mobile sizes, English/LTR and Persian/RTL, long and empty Timeline states, search/no-results, mobile History, Context, preserved Meeting route access, separate Review Queue access, and confirmation surfaces. No real record or service was used.
- No schema migration, SQLite access or mutation, AI/provider call, automatic Stage change, `opportunities.stage` synchronization, external executor, Gmail send, Google mutation, LinkedIn/WhatsApp send, or legacy-page deletion occurred. `frontend/src/pages/legacy-pages.tsx` remains unchanged.
- AWS Bedrock remains reserved/pending. All existing safety, provider, confirmation, Content Quality, `WebAdress`, and compatibility rules continue.

Phase 51G-B has now locked the required data and typed contracts. The current next recommended phase is Phase 51G-BI; explicit AI Composer and Decision Presentation execution remains a separate later phase.

## Direct Customer Offer Architecture — Phase 51G-A

Phase 51G-A establishes the documentation-only Direct Customer Digital Transformation offer architecture.

- Direct Customer becomes the target Digital Transformation commercial path; Partner/Reseller and Investor/Strategic paths remain separate and unchanged.
- Current source has no single structured relationship-type authority. A future explicit, reviewed Opportunity-scoped strategy discriminator is approved conceptually; Lead free-text fields, classifier inference, InoFit prose, and metadata remain compatibility signals only.
- The InoFamily Capability Library and versioned Industry Playbooks are reusable governed knowledge, not Company claims or runtime records in this phase.
- The Company Transformation Map is an evidence-backed planning layer that references an exact Playbook version. Company InoFit remains Company-level offer-selection authority.
- Transformation Initiatives become existing Opportunities only after explicit selection/review. No parallel transformation-Opportunity model is approved.
- Opportunity InoFit defines one selected transformation thesis. Lead Entry InoFit controls the person-specific entry approach and cannot invent Company need.
- A Direct Customer Transformation Proposal remains an existing versioned Sales Artifact and is upstream of new-strategy Outreach. One Outreach expresses one Proposal-backed thesis and remains in `communication_events`.
- Existing B3, InoFit, Opportunities, BattleFields, Artifacts, Timeline, Content Quality, legacy routes, and historical content remain readable. Unknown/legacy strategy is not guessed or bulk-regenerated.
- No migration, schema, runtime prompt, route, UI, AI call, data mutation, Opportunity/Artifact/Outreach generation, Google/Gmail mutation, or external execution occurred.
- All existing safety, provider, confirmation, channel, versioning, Content Quality, `WebAdress`, and local-data rules continue. AWS Bedrock remains reserved/pending.

Phase 51G-B has completed that exact contract design. The current next recommended phase is Phase 51G-BI — guarded additive migration implementation and disposable-fixture validation only.

## BattleFields v2 — Phase 51F

Phase 51F implements the first single-BattleField Workspace Shell and Context Timeline.

- The additive `battlefieldWorkspace` page-state route is separate from the existing `battlefields` operator/review route. It opens only from an exact stored BattleField ID and is not a default landing page.
- Backend `GET /api/battlefields-workspace/:id` and `GET /api/battlefields-workspace/:id/timeline` provide a cohesive typed read model and bounded Timeline pagination/filtering.
- Before rendering, the backend verifies that the BattleField, Lead, Company, and existing Opportunity still exist, the Opportunity belongs to the Company, and `opportunity_leads` still links the Lead and Opportunity. Invalid identity returns a typed conflict without guessing, repair, or replacement creation.
- `communication_events` remains the sole Timeline authority. Ordering uses persisted sent/created time ascending and Communication Event ID as the deterministic tie-breaker. Filters are All, Outreach, Replies, Follow-ups, Meetings, Artifacts, Stage, and Mapping/System.
- Meetings use existing `meetings.battlefield_id` scope and `meeting_source_events` attribution. Artifacts use existing `sales_artifacts`, `artifact_versions`, and `content_quality_checks`; quality remains `passed`, `warning`, `blocked`, or `not_checked`.
- The workspace shows compact unresolved Action Requests, Mapping Issues, capability state, deterministic work ordering, and a visibly read-only Stage suggestion. It does not create command payloads or expose mutation controls.
- Desktop uses compact identity, dominant Timeline, and work-context rails. Mobile uses Identity, Timeline, and Current Work panes. Persian RTL and English LTR are supported.
- Automated tests use in-memory SQLite and pure frontend fixtures. Browser QA used only synthetic typed API responses at the required desktop and mobile sizes; temporary servers were stopped and screenshots were not added to Git.
- No schema migration, authoritative database access or mutation, real Mapping resolution, capability activation, real Stage change, AI/provider call, external mutation, auto-send, or `opportunities.stage` synchronization occurred. Existing routes and pages remain active; `frontend/src/pages/legacy-pages.tsx` is unchanged.
- All Phase 51F tests and mandatory commands pass. AWS Bedrock remains reserved/pending. The 15 historical foreign-key violations remain separate legacy debt and were not repaired or reclassified.

The recommended next phase is Phase 51G — BattleField Explicit AI Composer & Decision Presentation Foundation, preserving explicit request, review, versioning, Content Quality, and confirmation boundaries.

## BattleFields v2 — Phase 51E

Phase 51E implements the BattleFields Read Models and Operator Review Surface.

- A new additive `battlefields` page-state route and one restrained navigation entry expose four areas: Overview, BattleFields, Mapping Review, and Operations. Existing routes and navigation remain active.
- Backend `/api/battlefields-review/*` endpoints provide live typed summaries, paginated BattleField and Mapping Issue presentations, BattleField detail, activation state, Action Request/Attempt inspection, and command audit.
- The frontend never parses Mapping storage JSON or displays raw payloads. Candidate, entity, Action Request, Attempt, and audit information is projected into allowlisted readable fields by the backend.
- Ambiguous Mapping candidates are not preselected. Resolution shows the complete Lead/Company/Opportunity identity and requires strong confirmation. Stale conflicts offer explicit reload and are never replayed automatically.
- Capability changes require explicit confirmation with compare-and-set state, reason, typed local actor, and stable per-attempt idempotency. Reads remain enabled; external executors remain hard-disabled.
- Stage suggestions are read-only. `communication_events` remains Timeline authority, `meeting_source_events` remains Meeting attribution authority, existing Artifact tables remain Artifact authority, and Content Quality remains non-Boolean.
- Automated tests use in-memory fixtures or pure frontend contract tests. Browser QA used synthetic typed API responses only; no authoritative database, real Mapping Issue, or customer record was changed.
- No schema migration, AI/provider call, external mutation, automatic Stage change, or `opportunities.stage` synchronization occurred. `frontend/src/pages/legacy-pages.tsx` remains unchanged.
- All Phase 51E required tests and checks pass. AWS Bedrock remains reserved/pending.

The recommended next phase is Phase 51F — BattleField Workspace Shell & Context Timeline. It must preserve legacy pages and authority boundaries and must not introduce implicit AI or external execution.

## BattleFields v2 — Phase 51D

Phase 51D implements the backend-only BattleFields Command Safety and Operational Integration layer.

- Migration `2026-08-04-battlefields-command-safety-v1` is guarded, additive, idempotent, and registered after the Phase 51C foundation migration.
- Reads remain enabled. `stage_commands`, `mapping_resolution`, and `compatibility_adapters` are independent, explicitly confirmed capabilities and default to disabled. `external_executors` is hard-disabled.
- Typed local Actor attribution, command source, correlation context, compare-and-set preconditions, idempotency, immutable Action Request attempts, and sanitized failure records are implemented.
- Mapping Issues can be explicitly resolved, ignored, deferred, or reopened. Resolution requires strong confirmation, validates the exact BattleField identity and current relationships, preserves original candidates/reason/evidence, and uses allowlisted adapters only.
- Existing `communication_events` remains the Timeline authority; readable command proposal, completion, disposition, and safe-failure events are additive.
- Existing Stage Action Requests now use activation checks and attempt history. No inference-driven Stage change or `opportunities.stage` synchronization exists.
- Existing Meetings, Artifacts/Versions, Content Quality, Timeline, Opportunities, routes, and pages remain authoritative and compatible. No parallel model was introduced.
- New tests use disposable in-memory SQLite only. Phase 51D did not open or mutate the authoritative database.
- No frontend, redirect, AI/provider call, external service mutation, Gmail/Google mutation, LinkedIn/WhatsApp send, implicit AI, or auto-send was added.
- All required Phase 51D checks pass. AWS Bedrock remains reserved/pending.

The recommended next phase is Phase 51E — BattleFields Read Models and Operator Review Surface. It should consume the typed command-safety APIs for an operator review experience without activating external executors or beginning full BattleField chat/UI convergence.

## BattleFields v2 — Phase 51C-V Validation Status

Phase 51C-V, completed through corrective subphase 51C-VF, validates the Phase 51C migration against an online-backup copy of the explicitly identified authoritative pre-51C database. The tool opens the source read-only, runs the actual migration twice only on a temporary copy outside the repository, verifies idempotency, legacy-column digests, Opportunity Stage preservation, identity/mapping/lifecycle invariants, foreign-key baselines, database integrity, and source fingerprints, then deletes the copy.

- Validator command: `npm run validate:battlefields:legacy-copy -- --source-db "$PWD/backend/data/inolead.sqlite"`.
- Validator-specific automated tests: PASS, 12 passed and 0 failed.
- Existing Phase 51C BattleField tests: PASS, 6 passed and 0 failed.
- Real-copy status: PASS WITH REVIEW QUEUE. Both migration runs passed, migration-record counts were 1/1, idempotency passed, 67 BattleFields and 216 open reviewable Mapping Issues were stable on the second run, and the temporary copy was removed.
- SQLite integrity is `ok`; all 11 legacy-table digests and the exact `opportunities.stage` digest are unchanged.
- Foreign-key baseline is 15 before, 15 after the first run, and 15 after the second run: 5 each in `b3_analysis`, `inofit_offers_legacy`, and `p3_analysis`. All are pre-existing; zero were introduced or resolved.
- Source main hash/size/timestamp and existing WAL were unchanged. An already-existing SHM coordination sidecar changed and is recorded as a warning under the narrow 51C-VF policy; no new WAL or SHM appeared.
- No source schema/record, frontend, AI/provider, or external service changed during 51C-V. Phase 51D was implemented later as described above.

The 216 Mapping Issues remain reviewable operational work. The 15 historical foreign-key violations remain separately scoped data-quality debt; Phase 51D did not silently repair them.

## BattleFields v2 — Phase 51C

Phase 51C implements the first guarded BattleFields Backend and SQLite foundation. Phase 51A remains the documentation foundation and Phase 51B remains the locked architecture contract.

- The locked identity is the required full triple `Lead + Company + existing Opportunity`; the Lead/Opportunity link and Opportunity/Company match must be valid.
- `battlefields.lifecycle_stage` is persisted for mapped/explicit BattleFields. Current `deriveEngagementLifecycle()` produces read-only suggestions and one-time migration seed evidence; `opportunities.stage` remains unchanged legacy/commercial data without automatic synchronization.
- `communication_events` remains the Timeline authority and intended additive extension point.
- Existing `sales_artifacts`, `artifact_versions`, and `artifact_exports` remain Artifact/version/export authorities. No parallel Artifact model is approved.
- `content_quality_checks` remains the non-Boolean Content Quality authority.
- Migration `2026-08-04-battlefields-backend-foundation-v1` adds protected `battlefields`, durable `battlefield_mapping_issues`, `action_requests`, approved nullable references, and existing Artifact/version extensions.
- Ambiguous identities and historical relationships remain unmapped and use durable, deduplicated Needs Mapping; first/latest-row selection and guessing are prohibited.
- Confirmed local Stage mutations use idempotent, replay-protected Action Requests and create one readable `communication_events` event in the same transaction.
- Safe BattleField query routes and limited local Action Request commands are implemented. No unrestricted Stage PATCH exists.
- Artifact edits/regeneration/rollback create new versions and update the current-version pointer transactionally; Content Quality remains authoritative and non-Boolean.
- Automated disposable in-memory migration tests pass twice with zero foreign-key violations. The primary user database was not used for testing.
- No frontend, redirect, AI generation/provider call, external executor, Gmail/Google mutation, LinkedIn/WhatsApp send, or automatic Stage synchronization was added.
- Existing pages and page-state routes remain active. Meetings, Proposals, Conversations, Emails, Audit, and Dashboard remain in their current implementation state.
- AWS Bedrock remains reserved/pending and must not be the only provider for a workflow until access and runtime compatibility are verified.
- All existing data, AI-execution, confirmation, channel, Content Quality, provider secrecy, `WebAdress`, and source-archive safety rules continue.

Phase 51D subsequently implemented the command-safety scope described above. Existing routes/pages remain active.

## Status

Historical phase reports have been moved to:

docs/quality/archive/phase-reports/

The report index is:

docs/quality/QUALITY_REPORTS_INDEX.md

The consolidated phase history is:

docs/quality/MASTER_PHASE_HISTORY.md

## Current Provider Status

### Google / Gemini / Vertex

Google remains the primary stable provider path for search-heavy and lead-discovery workflows.

### Azure OpenAI

Azure is available for selected review, message, B3, and proposal workflows according to the latest provider-routing reports.

### AWS Bedrock

AWS Bedrock is reserved/pending.

Reason:

- The AWS provider path was implemented backend-only.
- Live smoke tests reached the AWS provider.
- Runtime invocation returned sanitized Operation not allowed.
- The likely blocker is AWS account verification, region/model access, inference profile configuration, or Bedrock runtime compatibility.
- AWS readiness must not block non-AWS product work.

Until AWS account verification and Bedrock access are fixed:

- Do not make AWS the only provider for any workflow.
- Do not build frontend behavior around AWS.
- Do not run AWS smoke tests as part of normal QA.
- Keep AWS as reserved fallback infrastructure only.

## Required Commands For Implementation and Documentation Phases

npm run lint:structure
npm run typecheck
npm run check
npm run build

## Non-Negotiable Safety Rules

- Never rename WebAdress.
- Never reset, delete, or destructively migrate SQLite data.
- Use additive/idempotent migrations only.
- Do not inspect, print, summarize, copy, or expose .env.local secrets.
- Do not expose tokens or secrets to frontend code.
- Do not add behavior to frontend/src/pages/legacy-pages.tsx.
- No AI on page load.
- No AI on every keystroke.
- No auto-send.
- LinkedIn and WhatsApp remain copy-only.
- Gmail and Google Calendar/Meet/Docs/Slides/Drive mutations require explicit confirmation.
- Generated content must be reviewable/editable before use.
- No raw JSON or [object Object] in UI.
