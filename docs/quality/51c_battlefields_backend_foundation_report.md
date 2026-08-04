# Phase 51C — BattleFields Additive Schema & Backend Foundation Report

## Phase ID and Date

- Phase: 51C
- Date: 2026-08-04
- Final status: PASS

## Objective

Implement the first runtime BattleFields backend foundation from the locked Phase 51B contract: guarded additive persistence, deterministic mapping and lifecycle seeding, safe read APIs, confirmed local Stage mutation, Artifact version integrity, and disposable automated validation.

## Scope

This phase changed Backend, SQLite migration, automated tests, package scripts, and implementation/status documentation only. It did not implement BattleField frontend pages, navigation, redirects, AI generation, provider calls, external executors, or automatic lifecycle synchronization.

## Files Created

- `backend/src/db/battlefieldsMigration.ts`
- `backend/src/db/repositories/artifactVersioning.store.ts`
- `backend/src/db/repositories/battlefields.repo.ts`
- `backend/src/db/repositories/battlefields.store.ts`
- `backend/src/routes/battlefields.routes.ts`
- `backend/src/schemas/battlefield.schemas.ts`
- `backend/src/services/battlefieldLifecycle.service.ts`
- `backend/src/services/battlefields.commands.ts`
- `backend/src/services/battlefields.service.ts`
- `backend/src/tests/battlefields.test.ts`
- `docs/quality/51c_battlefields_backend_foundation_report.md`

## Files Changed

- `backend/src/db.ts`
- `backend/src/app.ts`
- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/db/repositories/salesArtifacts.repo.ts`
- `backend/src/routes/salesArtifacts.routes.ts`
- `backend/src/schemas/salesArtifact.schemas.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/utils/errors.ts`
- `backend/package.json`
- `package.json`
- `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- all frontend source, including `frontend/src/pages/legacy-pages.tsx`;
- current Lead, Company, Opportunity, Conversation, Meeting, Proposal, Audit, and provider routes except additive BattleField registration and Artifact version integration;
- existing migration modules and legacy table definitions;
- Google, Gmail, Calendar, Meet, Docs, Slides, Drive, Sheets, LinkedIn, WhatsApp, and AI-provider execution code;
- package lockfile, because no dependency was added;
- primary SQLite database, WAL/SHM files, uploads, runtime configuration, environment files, and source archives.

## Source and Reports Inspected

The required project governance, Product Vision, Engagement Workflow, UI/UX v2, Phase 51B architecture contract, current status/index, Phase 51A/51B reports, and relevant archived account, communication, Content Quality, meeting, Artifact, audit, and provider reports were inspected.

Current source inspection covered the migration runner, all affected migrations, Opportunities and `opportunity_leads`, Lead/Company repositories, communication events and effective chronology, Meetings and `meeting_source_events`, existing Artifact/version/export services, Content Quality repositories/services/schemas, audit persistence, current deletion/archive behavior, route registration, validation/error conventions, package scripts, and test availability.

## Exact Migration ID and Registration Order

- Migration ID: `2026-08-04-battlefields-backend-foundation-v1`
- Module: `backend/src/db/battlefieldsMigration.ts`
- Registered after `2026-06-30-sales-artifacts-v1` and before notification-state migration in `backend/src/db.ts`.
- Uses `schema_migrations` and one transaction. Calling it again returns current aggregate statistics without reapplying schema or backfill work.

## Schema Added

### `battlefields`

Adds protected non-null `lead_id`, `company_id`, and `opportunity_id`; approved checked `lifecycle_stage`; language, pinning, meeting and post-meeting readiness, closure data, seed source/reason/evidence, review flag, timestamps, and `UNIQUE(lead_id, company_id, opportunity_id)`.

### `battlefield_mapping_issues`

Adds a stable unique `mapping_key`, entity identity, ambiguity reason, candidate/source JSON, checked `open/resolved/ignored/deferred` status, selected resolution, actor/timestamps, and audit metadata. Original candidates and reasons are retained.

### `action_requests`

Adds BattleField/target identity, checked confirmation level, proposed/approved JSON payloads, source event, checked lifecycle status, actors/timestamps, failure information, globally unique idempotency key, expiry, and metadata.

## Guarded Columns Added

- `communication_events`: nullable `battlefield_id`, `action_request_id`, `artifact_id`.
- `meetings`: nullable `battlefield_id`. `meeting_source_events` remains the Meeting/Event authority.
- `sales_artifacts`: nullable `battlefield_id`, `current_version_id`, `latest_quality_check_id`; checked `content_format`; checked non-authoritative `quality_status_cache`.
- `artifact_versions`: `parent_version_id`, `trigger_reason`, `user_instruction`, `model_used`, `created_by`, checked `content_format`, `confidence_json`, and `latest_quality_check_id`.

No `meeting_id`, `opportunity_id`, or Content Quality authority was added to `communication_events`. No parallel Timeline, Artifact, Proposal, Version, Export, or Quality table was created.

## Indexes Added

- BattleFields: `idx_battlefields_lead`, `idx_battlefields_company`, `idx_battlefields_opportunity`, `idx_battlefields_pinned`, `idx_battlefields_stage`.
- Mapping: `idx_battlefield_mapping_status`, `idx_battlefield_mapping_entity`.
- Action Requests: `idx_action_requests_battlefield`, `idx_action_requests_target`, `idx_action_requests_source_event`.
- Timeline: `idx_communication_events_battlefield_time`, `idx_communication_events_action_request`, `idx_communication_events_artifact`.
- Meetings: `idx_meetings_battlefield`.
- Artifacts: `idx_sales_artifacts_battlefield`, `idx_sales_artifacts_current_version`, `idx_sales_artifacts_quality`, `idx_artifact_versions_parent`, `idx_artifact_versions_quality`.

All tables, columns, and indexes are guarded through `IF NOT EXISTS`, migration identity, or `PRAGMA table_info` checks.

## Foreign-Key Strategy

New BattleField identity references use `ON DELETE RESTRICT`. A Lead, Company, or Opportunity cannot be deleted while it owns BattleField history. This strengthens only the new identity and does not rebuild or destructively rewrite existing tables or legacy deletion semantics. BattleField-scoping references on existing operational records use nullable `ON DELETE SET NULL`; Action Requests retain protected BattleField identity. Closing remains separate from deletion.

## BattleField Identity Validation

Creation validates that Lead, Company, and Opportunity exist; Opportunity belongs to Company; and `opportunity_leads` explicitly links Lead and Opportunity. Only the exact full Triple can return an existing BattleField. Missing/mismatched relationships return typed 404 or 422 errors. No Opportunity name/type or commercial field is duplicated.

## Needs Mapping and Backfill

Backfill creates a BattleField only when a Lead has exactly one valid explicit Opportunity relationship with a valid Company. Zero or multiple candidates create durable deduplicated mapping issues. Historical Events, Meetings, and Artifacts map only when exactly one BattleField candidate is valid; otherwise they remain readable and unmapped. Artifact Versions inherit the parent Artifact scope. No first/latest-row, `LIMIT 1`, name, Company, or implicit Opportunity guess is used for BattleField mapping.

## Initial Lifecycle Seeding

Seeding loads mapped communication events in effective chronological form and delegates to the existing deterministic engagement lifecycle. It maps conclusive draft, sent/waiting, due follow-up, and reply evidence; ambiguous first-message, meeting, and proposal-handoff states remain conservative and review-required. Seed source, reason, evidence IDs, and review state are stored once. A readable `battlefield_stage_initialized` Timeline event is created idempotently. Seeding never updates `opportunities.stage` and is not ongoing synchronization.

## Action Request Behavior

Phase 51C activates only local `stage_change` Action Requests with `one_click` or `strong` confirmation. Confirmation revalidates request state, expiry, actor, BattleField, current Stage, and approved target Stage. Compare-and-set state changes, BattleField mutation, Action Request completion, and one readable Timeline event share a transaction. Repeated confirmation returns the prior result and cannot create another mutation/event. Reusing an idempotency key with a different scope or payload returns a typed conflict. Ignore/cancel create outcome events and never mutate Stage. Safe local execution failure records `failed`; retry is explicit. `none` and `external_mutation` cannot execute a local Stage mutation.

## Timeline Extensions

`communication_events` remains the only Timeline authority. BattleField reads omit raw stored metadata and expose typed event fields. Stage initialization, confirmed Stage changes, and Action Request outcomes use readable event types. Meeting attribution continues through `meeting_source_events`; `meetings.battlefield_id` supplies BattleField scope only.

## Artifact and Content Quality Extensions

Existing `sales_artifacts`, `artifact_versions`, `artifact_exports`, and `content_quality_checks` remain authoritative. Manual edits, generation/regeneration paths, and rollback create new immutable versions and update `current_version_id` in the same transaction. Rollback creates a new child version from historical content. Content/current-version changes clear the cached quality reference and set cache status to `not_checked`. Quality lookup is content-hash-aware; the cache remains non-authoritative and preserves `passed`, `warning`, `blocked`, and `not_checked` only.

## Backend Routes Added

Queries:

- `GET /api/battlefields`
- `GET /api/battlefields/pinned`
- `GET /api/battlefields/:id`
- `GET /api/battlefields/:id/timeline`
- `GET /api/battlefields/:id/context`
- `GET /api/battlefields/:id/stage-suggestion`
- `GET /api/battlefields/:id/action-requests`
- `GET /api/battlefield-mapping-issues`

Controlled commands:

- `POST /api/battlefields`
- `POST /api/battlefields/:id/action-requests`
- `POST /api/action-requests/:id/confirm`
- `POST /api/action-requests/:id/ignore`
- `POST /api/action-requests/:id/cancel`
- `POST /api/action-requests/:id/retry`
- `POST /api/sales-artifacts/:id/rollback`

No generic BattleField PATCH or unrestricted Stage update exists. Error handling now preserves typed 400, 404, 409, and 422 statuses/codes while retaining sanitized messages.

## Automated Test Infrastructure

- Command: `npm run test:battlefields`
- Runner: Node built-in test runner through existing `tsx`; no dependency added.
- Database method: SQLite `:memory:` fixture only.
- Test modules import injection-safe migration/store/command code and do not import runtime configuration or global database setup.
- Coverage includes two-run migration idempotency, original-record preservation, foreign keys/indexes, Triple validation, ambiguous mapping, protected identity deletion, read-only suggestions, exactly-once Stage confirmation, ignore/cancel safety, Opportunity Stage preservation, Artifact versioning/rollback/cache invalidation, and aggregate reporting.

## Disposable-Database Aggregate Results

These counts are synthetic fixtures and contain no customer data.

| Aggregate | Before | After first run | After second run |
| --- | ---: | ---: | ---: |
| Leads | 5 | 5 | 5 |
| Companies | 2 | 2 | 2 |
| Opportunities | 4 | 4 | 4 |
| Opportunity links | 4 | 4 | 4 |
| Communication events | 2 | 4 | 4 |
| Meetings | 2 | 2 | 2 |
| Sales artifacts | 2 | 2 | 2 |
| Artifact versions | 1 | 1 | 1 |
| Artifact exports | 1 | 1 | 1 |
| Content Quality checks | 1 | 1 | 1 |
| BattleFields | — | 2 | 2 |
| Open mapping issues | — | 7 | 7 |
| Mapped / unmapped Events | — | 3 / 1 | 3 / 1 |
| Mapped / unmapped Meetings | — | 1 / 1 | 1 / 1 |
| Mapped / unmapped Artifacts | — | 1 / 1 | 1 / 1 |
| Review-required seeds | — | 1 | 1 |

The two additional Timeline rows are the required readable initial-stage events for the two valid BattleFields. No existing row count decreased and all original fixture records remained present.

## Foreign-Key and Idempotency Verification

- `PRAGMA foreign_key_check`: zero violations.
- Second migration invocation: no duplicate table/backfill work and identical aggregate state.
- Duplicate full Triple: returns the exact existing BattleField.
- Different Opportunity: creates a distinct identity.
- Mapping issue keys: stable and deduplicated.
- Repeated Action Request confirmation: one Stage mutation and one completion event.
- Reused idempotency key with a different payload: typed conflict.

## Required Command Results

Fresh final commands on 2026-08-04:

| Command | Result | Exact outcome |
| --- | --- | --- |
| `npm run test:battlefields` | PASS | Exit 0; 6 tests passed, 0 failed; in-memory aggregate output recorded above. |
| `npm run lint:structure` | PASS | Exit 0; `Structure lint passed.` |
| `npm run typecheck` | PASS | Exit 0; Backend TypeScript check and frontend TypeScript/Vite build succeeded; 1707 modules transformed. |
| `npm run check` | PASS | Exit 0; Backend TypeScript check and frontend TypeScript/Vite build succeeded; 1707 modules transformed. |
| `npm run build` | PASS | Exit 0; Backend and frontend production builds succeeded; 1707 frontend modules transformed. |
| `npm run build --workspace backend` | PASS | Exit 0; Backend TypeScript production build succeeded. |
| `git diff --check` | PASS | Exit 0; no whitespace errors. |

## Manual and Safety Verification

- No existing fixture record was deleted and no existing row count decreased.
- Primary user SQLite data was not opened or modified by migration tests.
- No WAL/SHM, upload, environment, or runtime file was added to Git.
- `.env` and `.env.local` were not inspected.
- Full Triple uniqueness and relationship validation passed.
- Ambiguous records remained unmapped and durable issues were deduplicated.
- Timeline authority remains `communication_events`; Meeting/Event authority remains `meeting_source_events`.
- Existing Artifact, Version, Export, and Content Quality fixtures remained readable.
- Stage suggestions were read-only; exactly one confirmed mutation produced exactly one Timeline event.
- `opportunities.stage` remained unchanged.
- No AI/provider call or external-service mutation occurred.
- Frontend and legacy pages were not changed.

## Compatibility Decisions

Legacy routes/pages and nullable historical relationships remain readable. New structures are additive. New query routes do not redirect or replace Conversations, Meetings, Proposals, Emails, Audit, or Dashboard. The migration is rollback-safe by disabling new adapters/commands rather than dropping tables. AWS Bedrock remains reserved/pending and unrelated to this phase.

## Known Risks

- Migration coverage on real legacy data is unknown until an explicitly authorized disposable copy is tested; this phase intentionally reports only synthetic aggregates.
- Leads with zero or multiple valid Opportunities may produce a substantial mapping-review queue.
- `ON DELETE RESTRICT` can surface conflicts in future delete workflows; current runtime uses archive/update behavior and no destructive deletion endpoint was found.
- External exactly-once execution remains unimplemented; Phase 51C rejects external Action Request execution.
- Full multi-user authentication/authorization and actor identity remain deferred under the local trusted-user model.
- Initial meeting/proposal lifecycle interpretation remains conservative and review-required.

## Deferred Work

- Mapping-issue resolution command/UI and full review workflow.
- Additional local Action Request categories and field-level authorization.
- Activation switches, operational conflict/reconciliation tooling, and richer command audit.
- Decision Presentation persistence/staleness contract.
- External mutation executors and provider-specific idempotency.
- BattleField frontend, chat/Context Drawer, navigation, Dashboard convergence, and legacy redirects.

## Recommended Next Phase

Phase 51D — BattleFields Command Safety and Operational Integration. It should harden command authorization and activation, add safe mapping-resolution and compatibility adapters, test operational conflicts, and preserve all confirmation and provider boundaries before complete frontend convergence.

## Final Sign-Off

PASS. Phase 51C implemented the additive BattleFields Backend and SQLite foundation, passed all required checks on a disposable in-memory database, preserved legacy compatibility, and did not start frontend convergence. No commit or push was performed, as required by the phase request.
