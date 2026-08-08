# InoLead Current Project Status

This file is the current operational documentation entry point for InoLead.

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

The next recommended phase remains Phase 51G-B — Capability Library, Industry Playbook, and Transformation Map Data Foundation. Explicit AI Composer and Decision Presentation execution should remain a separate later phase after typed contracts, Artifact versioning, Content Quality, and confirmation behavior are approved.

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

The recommended next phase is Phase 51G-B — Capability Library, Industry Playbook, and Transformation Map Data Foundation. It must design the exact additive schema, Opportunity strategy adapter, version references, API contracts, idempotent migration plan, and compatibility policy before implementation or AI generation.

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
