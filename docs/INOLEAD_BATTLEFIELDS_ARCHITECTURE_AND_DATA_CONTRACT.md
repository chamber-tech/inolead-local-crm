# InoLead BattleFields Architecture and Data Contract

Status: Phase 51B approved architecture contract with the Phase 51C backend foundation recorded below. The contract remains authoritative; complete BattleField UI and operational convergence are not implemented.

### Phase 51C implementation record

Phase 51C implements migration `2026-08-04-battlefields-backend-foundation-v1` after the existing sales-artifact migration and before notification-state migration. It adds protected BattleField identity, dedicated mapping issues, Action Requests, approved Timeline references, BattleField scope on Meetings and existing Artifacts, Artifact Version provenance, deterministic backfill/seeding, safe read routes, and confirmed local Stage commands. `meeting_source_events` remains Meeting/Event authority; `meetings.battlefield_id` is only BattleField scope. Legacy routes and UI remain active, and no external executor or automatic Stage synchronization is activated.

## 1. Status and Scope

Phase 51B resolves the data-authority, identity, mapping, command, and rollout decisions that must precede a BattleFields migration. It is documentation and architecture only. It does not add a table, column, migration, repository, route, UI component, backfill, synchronization process, or runtime behavior.

The target operational unit remains:

`Lead + Company + existing Opportunity`

Current implementation truth remains the source code and current quality reports. Phase 51C may implement only the additive schema foundation and compatibility contracts approved here; UI convergence and route redirects remain later work.

## 2. Current Repository Findings

Source inspection established the following current facts:

- SQLite migrations are registered through `schema_migrations`, run transactionally, and use guarded additive helpers.
- `opportunities` already owns Opportunity title, description, stage, status, value, currency, confidence, and company association.
- `opportunity_leads` already represents explicit Lead-to-Opportunity relationships.
- Current Opportunities may have a nullable Company, and current deletion behavior includes `SET NULL` and `CASCADE` relationships. These current semantics are not sufficient for protected BattleField identity.
- `communication_events` is the current communication Timeline authority. It is Lead-scoped and supports typed events, direction, status, body/summary, timestamps, replacement/reply links, and `metadata_json`.
- `deriveEngagementLifecycle()` deterministically derives an operational conversation state from ordered active communication events. It does not persist a BattleField stage.
- `opportunities.stage` is an existing commercial compatibility field; it is not the target BattleField engagement lifecycle.
- `sales_artifacts`, `artifact_versions`, and `artifact_exports` already exist and are the current Artifact, version, and export authorities.
- `content_quality_checks` already owns the non-Boolean states `passed`, `warning`, `blocked`, and `not_checked`, plus issue, warning, suggestion, blocked-reason, confidence, and audit data.
- Meetings already have lifecycle extensions and the `meeting_source_events` relation. This join supports more than one event per meeting and must not be displaced by a competing direct event-to-meeting authority.
- Current audit findings belong to audit runs, can be reopened or auto-resolved by reruns, and may disappear with their owning run. Those semantics do not provide durable mapping-review authority.
- Current backend boundaries use `/api` route registration, schema validation, repositories/services, and explicit confirmations for sensitive operations.
- No BattleField table, Action Request persistence, BattleField route, or typed Decision Presentation persistence currently exists.
- No automated test suite for these domains is registered in the current package scripts; Phase 51C must add and execute the acceptance tests defined below.

Existing repository helpers that select the latest or first row, including Opportunity lookups using `ORDER BY ... LIMIT 1`, may remain valid for their current runtime purpose. They are expressly inadmissible for BattleField identity, backfill, or ambiguity resolution.

## 3. BattleField Identity

The identity is the full, non-null triple:

`lead_id + company_id + opportunity_id`

The future logical uniqueness contract is:

`UNIQUE(lead_id, company_id, opportunity_id)`

All three references are required. A valid BattleField must satisfy all of these conditions:

- the Lead exists;
- the Company exists;
- the Opportunity exists;
- the Opportunity belongs to that Company;
- the Lead is explicitly linked to the Opportunity through `opportunity_leads`.

The BattleField references the existing Opportunity. It does not duplicate `opportunity_name`, `opportunity_type`, title, description, stage, value, currency, or Opportunity metadata as identity fields. A new conversation for the same triple adds Timeline events to the existing BattleField. A materially different Opportunity creates a different BattleField even when Lead and Company are unchanged.

A Lead without a valid Company or Opportunity does not become an incomplete BattleField. The user must create or select an Opportunity explicitly, or the record must enter Needs Mapping.

## 4. Referential Integrity

BattleField identity is historical business context and must not disappear silently. The implementation design must provide protected or restrictive identity relationships:

- deleting a Lead must not cascade-delete BattleField history;
- deleting a Company must not silently detach a BattleField;
- deleting an Opportunity must not erase BattleField identity;
- closing a BattleField is distinct from deleting any identity record;
- BattleFields are normally closed, not deleted.

Phase 51C must inspect every existing deletion workflow and the exact SQLite foreign-key behavior before choosing constraints or adapters. Existing nullable and cascading relationships must be preserved for legacy data unless an additive, verified compatibility strategy safely strengthens future BattleField creation. No destructive table rebuild or deletion behavior is authorized by this contract.

## 5. Current and Target Authority Matrix

| Concern | Current runtime authority | Target runtime authority | Compatibility rule |
| --- | --- | --- | --- |
| Opportunity commercial data | `opportunities` | `opportunities` | BattleFields reference it and do not duplicate its identity or commercial fields. |
| Opportunity commercial stage | `opportunities.stage` | Remains legacy/commercial until separately approved | Readable for compatibility; never treated as automatic BattleField lifecycle synchronization. |
| Communication Timeline | `communication_events` | Extended `communication_events` | No competing authoritative Timeline table. |
| Operational conversation signal | `deriveEngagementLifecycle()` | Same deterministic derived signal | Read-only input to suggestions and migration seeding, never stage authority. |
| Engagement lifecycle | Does not exist as BattleField runtime state | `battlefields.lifecycle_stage` | Authoritative only after controlled write activation. |
| Meeting readiness | Current meeting lifecycle fields and related records | Existing meeting model, presented in BattleField context | Separate from BattleField lifecycle. |
| Artifact | `sales_artifacts` | Extended `sales_artifacts` | No parallel Artifact or Proposal authority. |
| Artifact version | `artifact_versions` | Extended `artifact_versions` | Every edit/regeneration/rollback creates a new version. |
| Export history | `artifact_exports` | `artifact_exports` | No parallel export-history table. |
| Content Quality | `content_quality_checks` | `content_quality_checks` | Caches are non-authoritative and invalidated on content change. |
| Mapping review | No durable BattleField mapping model | Dedicated mapping-issue persistence | May be surfaced through Audit & Data Quality, but is not stored as an audit-run finding. |

## 6. Lifecycle-Stage Authority

Before migration, `communication_events`, derived `engagementLifecycle`, and `opportunities.stage` retain their current meanings; no BattleField lifecycle exists.

After the future migration and controlled rollout:

- `battlefields.lifecycle_stage` is the sole authoritative engagement lifecycle for a BattleField;
- `engagementLifecycle` remains a deterministic signal that can recommend a stage;
- `opportunities.stage` remains a readable legacy/commercial field until a separately approved commercial-stage strategy exists;
- there is no automatic one-way or two-way synchronization between Opportunity stage and BattleField lifecycle;
- an adapter may present both values with their distinct meanings, but it must not conceal a conflict or create dual authority.

The lifecycle values are `Preparing`, `Ready for Outreach`, `Outreach Drafted`, `Sent`, `Awaiting Reply`, `Reply Received`, `Meeting Proposed`, `Meeting Scheduled`, `Meeting Held`, `Follow-up`, `Proposal Drafted`, `Proposal Sent`, `Negotiation`, `Won`, `Lost`, and `Nurture`.

Meeting preparation and post-meeting readiness remain separate tracks. Opportunity commercial stage remains separate. None may be overloaded into `lifecycle_stage`.

Inference-driven stage transitions are forbidden. A stage changes only through a confirmed Suggested Stage Action Request or as a declared deterministic consequence of the same explicit confirmed user action. A confirmed Gmail send may set `Sent`. A detected reply or meeting event may only suggest a transition. Time, sentiment, or confidence alone never changes stage.

Every actual stage mutation must atomically produce a readable Timeline event with previous stage, new stage, actor, timestamp, source action, and reason.

## 7. Stage-Suggestion Contract

The following is conceptual TypeScript, not implementation code:

```ts
type StageSuggestion = {
  battlefieldId: number;
  currentStage: BattleFieldLifecycleStage;
  suggestedStage: BattleFieldLifecycleStage;
  reason: string;
  evidenceEventIds: number[];
  source: "engagement_lifecycle" | "meeting" | "artifact" | "manual_rule";
  confidence?: {
    label: string;
    factors: Array<{ name: string; assessment: string }>;
  };
  requiresConfirmation: true;
};
```

Suggestion generation is read-only, creates no external side effect, and never mutates the BattleField. Confirmation is represented by an Action Request. Ignored suggestions remain attributable, and the user may edit the request to confirm a different stage. No `shouldSyncStage()` or equivalent automatic mapping contract is approved.

## 8. Timeline Authority

`communication_events` remains the single authoritative Timeline source and is extended additively. Existing rows remain readable whether or not they can be mapped to a BattleField.

### 8.1 Reference decision table

| Reference from `communication_events` | Reason and expected query use | First-class nullable column? | Compatibility impact |
| --- | --- | --- | --- |
| `battlefield_id` | Primary BattleField Timeline filtering, recent-history queries, and identity scope | Yes | Additive; historical nulls remain valid and are mapped only when unambiguous. |
| `action_request_id` | Direct attribution of proposal, confirmation, execution, completion, ignore, and failure events | Yes | Additive; old events remain null. Action Request also retains its source event for provenance. |
| `artifact_id` | Directly opens the authoritative Artifact from create/version/quality-related Timeline events | Yes | Additive; existing metadata remains readable during transition. |
| `meeting_id` | Current `meeting_source_events` already provides a first-class many-to-many relation | No | Preserve the join as authority; `metadata_json` may retain a compatibility display hint. |
| `opportunity_id` | Derivable from the BattleField identity; duplication could conflict | No | Historical explicit Opportunity hints may remain in metadata and may support mapping, but are not separate authority. |
| `content_quality_check_id` | Quality checks already point to their target entity/content and may have multiple records | No | Quality event metadata may carry a check identifier; quality authority remains the check table. |

Stage changes, Action Request outcomes, Artifact creation/version activity, meetings, and Content Quality results must create or reference readable events. Serialized provider or implementation payloads may remain in `metadata_json`, but fields needed for identity, integrity, or frequent relational queries must follow the decisions above. Metadata must not become a competing relationship authority.

## 9. Artifact and Artifact Version Authority

`sales_artifacts`, `artifact_versions`, and `artifact_exports` remain authoritative. Phase 51C may extend them; it must not create another Artifact, Proposal, version, or export-history model solely for BattleFields.

Conceptual additive fields may include:

- on `sales_artifacts`: `battlefield_id`, `current_version_id`, `content_format`, `latest_quality_check_id`, and non-authoritative `quality_status_cache`;
- on `artifact_versions`: `parent_version_id`, `trigger_reason`, `user_instruction`, `model_used`, `created_by`, `content_format`, `confidence_json`, and `latest_quality_check_id`.

Exact fields, constraints, and migration ordering remain Phase 51C implementation decisions. `artifact_versions` inherits BattleField identity through its parent Artifact; a duplicate `battlefield_id` on each version is not approved unless a later query analysis proves it necessary without creating inconsistency.

Every user edit, regeneration, and rollback creates a new version. Rollback derives a new version from a historical parent and never removes history. The service transaction must create the version and update the Artifact's current-version pointer together. Legacy Markdown may remain for compatibility and must be rendered safely; new formats prefer `plain_text` or `structured_blocks` according to artifact type.

## 10. Content Quality Authority

`content_quality_checks` remains authoritative. Quality is never Boolean and must preserve `passed`, `warning`, `blocked`, and `not_checked`, along with issues, warnings, suggestions, blocked reasons, confidence factors, checker provenance, and explicit warning override attribution.

The relationship is:

1. an Artifact points to its current Artifact Version;
2. a Version has stable content and a deterministic content hash;
3. a Content Quality check applies to that version/content hash and target entity;
4. the latest applicable check determines current quality evidence;
5. send readiness combines the authoritative quality state with channel confirmation rules.

An Artifact cache is display-only. It must identify or be derivable from the latest applicable check and must be invalidated whenever the current version or content hash changes. `blocked` content is not send-ready. A `warning` may proceed only through the existing explicit, attributable override rule. A version without an applicable check is `not_checked`, not passed.

## 11. Action Request State Machine

Action Requests are the target mechanism for AI-proposed or workflow-proposed mutations requiring confirmation. Their conceptual fields are:

- `id`, `battlefield_id`, `action_category`, `request_type`;
- `target_entity_type`, `target_entity_id`, `confirmation_level`;
- `proposed_payload_json`, `approved_payload_json`, `suggestion_reason`, `source_event_id`;
- `status`, `created_by`, `confirmed_by`;
- `created_at`, `confirmed_at`, `executed_at`, `resolved_at`;
- `failure_code`, `failure_message`, `idempotency_key`, `expires_at`, `metadata_json`.

This is a conceptual field contract, not a schema.

### 11.1 States and transitions

- `proposed` may become `edited`, `confirmed`, `ignored`, or `cancelled`.
- `edited` may become `edited`, `confirmed`, `ignored`, or `cancelled`.
- `confirmed` may become `executing` after status, expiry, actor, target, payload, and current-state validation.
- `executing` becomes `completed` or `failed`.
- `failed` may be retried only by an explicit retry command that revalidates the request and records a new execution attempt.
- `completed`, `ignored`, and `cancelled` are terminal outcomes.

Confirmation levels are:

- `none`: classification for non-mutating read, analysis, or draft commands; it cannot silently authorize a stored or external mutation;
- `one_click`: reversible local CRM mutations;
- `strong`: destructive, broad, bulk, relationship, merge, or reassignment mutations;
- `external_mutation`: Gmail and Google Calendar/Meet/Docs/Slides/Drive/Sheets mutations after review and explicit confirmation.

LinkedIn and WhatsApp remain copy-only. A later manual `Mark as Sent` is its own explicit local action.

### 11.2 Execution, idempotency, and replay protection

Confirmation uses compare-and-set status validation and a stable idempotency key. A repeated confirmation returns the previously recorded outcome or a conflict; it never executes twice. Within one local transaction, the command validates the target state, records execution state, performs the local mutation, records completion/failure, and creates the Timeline event.

An external service call cannot be atomically committed with SQLite. Its executor must persist an idempotent attempt before the call, use provider-supported idempotency where available, reconcile an uncertain outcome safely, and never retry blindly. Failure leaves a reviewable `failed` request and Timeline event.

## 12. Command/Query API Contract

Conceptual queries:

- `GET /api/battlefields`
- `GET /api/battlefields/pinned`
- `GET /api/battlefields/:id`
- `GET /api/battlefields/:id/timeline`
- `GET /api/battlefields/:id/context`
- `GET /api/battlefields/:id/stage-suggestion`
- `GET /api/battlefields/:id/action-requests`

Conceptual commands:

- `POST /api/battlefields`
- `POST /api/battlefields/:id/action-requests`
- `POST /api/action-requests/:id/confirm`
- `POST /api/action-requests/:id/ignore`
- `POST /api/action-requests/:id/cancel`
- `POST /api/action-requests/:id/retry`

Narrow commands may persist pin/unpin or BattleField language. They cannot mutate lifecycle, relationships, or external services. A generic unrestricted `PATCH /api/battlefields/:id` is not approved, especially for stage changes.

Request schemas validate types, full identity, payload allowlists, confirmation evidence, and idempotency at the route boundary. The current product is local-first and does not establish a complete multi-user authorization model; until one exists, commands operate under the trusted local-user assumption while still recording an explicit actor. Future authentication must enforce BattleField and target-entity authorization without weakening confirmation.

Confirmation and business invariants are enforced in the command service, not only the frontend. Local mutation, Action Request state, and Timeline creation share a transaction. Expected errors distinguish invalid input (`400`), missing entity (`404`), stale/conflicting state or replay (`409`), and a valid request that violates a business rule (`422`). Responses expose typed presentation fields, not raw JSON or provider payloads.

### 12.1 Decision Presentation query contract

Decision Presentation is a typed backend projection built from current intelligence and evidence. It includes why the Lead matters, buying signals, recommended offer, entry angle, risks, evidence references, multi-factor confidence, relationship strength, next best action, account context, related BattleFields, and coordination suggestion. The frontend never constructs it by parsing, slicing, regex extraction, or truncation of Markdown reports.

Whether this projection is derived on request or stored as a versioned/cacheable record remains deferred until regeneration, staleness, and evidence-version policies are specified. Provider routing remains a backend implementation detail.

## 13. Repository Contract

The future repository must use full identity:

```ts
getByIdentity(leadId: number, companyId: number, opportunityId: number)
```

Conceptual operations include `createFromIdentity`, `listByLead`, `listByCompany`, `listByOpportunity`, `listPinned`, `listRecent`, and `getContext`. Creation validates all relationships and handles a uniqueness conflict by returning the existing exact triple, never a different row.

The following contracts are forbidden:

- treating `getByLeadAndCompany()` as sufficient identity;
- `findOrCreate()` that ignores Opportunity;
- selecting the first or latest candidate;
- name-based Opportunity identity;
- a public unrestricted stage update.

Stage mutation belongs to the confirmed command/Action Request transaction, not a general repository update method.

## 14. Deterministic Mapping Rules

An automatic BattleField backfill is allowed only when the Lead, Company, and Opportunity exist, `opportunity_leads` explicitly links Lead and Opportunity, the Opportunity Company matches, and exactly one valid triple exists.

Mapping must never use arbitrary `LIMIT 1`, first/latest row selection, Opportunity-name matching, Company guessing, silent fallback, or implicit Opportunity selection.

- More than one valid Opportunity produces Needs Mapping.
- No valid Opportunity produces Needs Mapping; no incomplete BattleField is created.
- Company conflict produces Needs Mapping.
- A historical communication event maps only when exactly one valid BattleField candidate exists.
- If a Lead and Company have multiple BattleFields, an explicit verifiable Opportunity reference may disambiguate; otherwise the event remains unmapped and receives a mapping issue.
- Meetings, meeting summaries, proposal handoffs, Artifacts, and exports follow the same exactly-one-candidate rule.
- Artifact Versions inherit the mapping of their authoritative parent Artifact; they are not guessed independently.
- Unmapped legacy records remain readable through legacy paths.

## 15. Needs Mapping Contract

Needs Mapping will use dedicated future persistence rather than `intelligence_audit_items`. Audit findings are run-owned, may be automatically resolved or reopened by reruns, and do not provide stable candidate/resolution semantics. Mapping decisions must be durable and must not disappear with an audit run.

The conceptual mapping issue contains:

- issue ID, entity type, and entity ID;
- candidate BattleField identities in `candidate_identities_json`;
- ambiguity reason and source references in `source_references_json`;
- status: `open`, `resolved`, `ignored`, or `deferred`;
- selected resolution in `selected_resolution_json`;
- resolved by and resolved at;
- audit/provenance metadata in `audit_metadata_json`.

Exact table naming is deferred to Phase 51C. The issues may be displayed through Settings > Audit & Data Quality using a read adapter, but their persistence and lifecycle remain separate from audit-run findings. Resolution is an explicit command, preserves the original candidates and reason, records the actor, and never rewrites history silently.

## 16. Initial Stage Seeding

Phase 51C must not create a simplified unordered SQL lifecycle engine. For each unambiguously mapped BattleField, the seeder must load relevant events through repository conventions, order active events by the same chronology semantics used by the current lifecycle service, and reuse or adapt that deterministic logic.

It must consider current drafts, sent events, replies, follow-up state, meetings, proposal handoffs, removed/replaced events, and effective event timestamps. The conceptual result is:

```ts
type InitialStageSeed = {
  stage: BattleFieldLifecycleStage;
  source: "migration_derived";
  reason: string;
  evidenceEventIds: number[];
  requiresReview: boolean;
};
```

Known ambiguities are explicit:

- `needs_first_message` may mean `Preparing` or `Ready for Outreach`;
- `sent_waiting_reply` normally suggests `Awaiting Reply`, not merely `Sent`;
- `meeting_opportunity` may reflect proposed, scheduled, held, or summarized evidence;
- `proposal_handoff` does not prove that a Proposal was drafted.

Unambiguous results are one-time migration seeds with provenance, not ongoing synchronization. Ambiguous interpretation produces Stage Review or Needs Mapping. The implementation records a readable initial-stage Timeline event only after the BattleField and event references are valid.

## 17. Migration Order

Phase 51C must evaluate and document this additive order:

1. Create guarded BattleField persistence.
2. Create dedicated Needs Mapping persistence.
3. Create Action Request persistence.
4. Add approved nullable BattleField/reference columns to existing tables.
5. Add approved Artifact and Artifact Version extension columns.
6. Add guarded indexes.
7. Backfill only unambiguous BattleField identities.
8. Backfill only unambiguous event, meeting, and Artifact relationships.
9. Seed lifecycle stages with chronology-aware provenance.
10. Emit or prepare initial readable system Timeline events.
11. Validate foreign keys, counts, identities, and unresolved ambiguity counts.
12. Enable read adapters.
13. Enable write commands only after validation.
14. Keep legacy pages and routes active.
15. Do not redirect UI in Phase 51C.

The implementation must use `schema_migrations`, guarded column checks, guarded table/index creation, migration-safe idempotent backfills, and second-run verification. It must never reset SQLite, delete existing records, or destructively rewrite user data.

## 18. Rollout Strategy

1. **Schema foundation:** additive structures only; no UI, route removal, or authoritative write switch.
2. **Backfill dry-run and analysis:** count unambiguous and ambiguous candidates, create mapping issues, and validate relationships without guessing.
3. **Development-database validation:** use a safe development database or explicit copy, never the primary user database; verify idempotency, counts, and historical reads.
4. **Read adapter:** read BattleFields where available and safely fall back to legacy behavior; writes remain unchanged.
5. **Controlled write activation:** enable BattleField creation and Action Requests only after validation, while preserving legacy compatibility and without redirecting UI.
6. **Later UI integration:** a separate future phase, outside 51B and 51C.

## 19. Rollback-Safe Behavior

Migrations are additive. Legacy reads and routes remain available. New reads or writes can be disabled without deleting new data, and failure leaves current behavior usable. Rollback does not drop tables, delete rows, reverse user mutations, or require a destructive down migration. Any compatibility adapter must be feature-switchable and must expose conflicts rather than rewriting the legacy Opportunity stage.

## 20. Phase 51C Acceptance Tests

### Migration

- First run succeeds; second run performs no duplicate work.
- Existing tables and records remain present; no existing row count unexpectedly decreases.
- No environment, upload, runtime, WAL, or SHM file changes.
- Foreign-key checks pass and approved indexes exist.
- Ambiguous mappings are never silently assigned.

### Identity and backfill

- The same full triple returns one BattleField; a different Opportunity produces a different BattleField.
- Missing Lead, Company, or Opportunity is rejected.
- Company/Opportunity mismatch and missing Lead/Opportunity linkage are rejected.
- Exactly one valid mapping is linked; multiple or zero Opportunities produce Needs Mapping.
- Ambiguous historical events remain unmapped.
- Meetings and Artifacts link only with one valid BattleField.
- No first-row or `LIMIT 1` guessing is present.

### Lifecycle and Action Requests

- Derived engagement state produces a suggestion only and does not mutate lifecycle.
- Confirmed Action Request mutates once and produces an event.
- Ignored suggestion does not mutate.
- Repeated confirmation does not execute twice.
- Positive sentiment cannot mark `Won` or `Lost`; elapsed calendar time cannot mark `Meeting Held`.
- Opportunity commercial stage is not silently synchronized.

### Artifact and Content Quality

- Existing Artifacts, versions, and exports remain readable.
- Edit, regeneration, and rollback each create a new version.
- Content Quality remains non-Boolean; `blocked` is not send-ready.
- Quality cache invalidates when content/current version changes.
- Warning overrides remain explicit and attributable.

### Timeline and safety

- Stage mutation and Action Request completion create readable events.
- Existing communication events remain readable and no competing Timeline table exists.
- No AI runs on page load, component mount, field change, drawer open, Timeline view, or keystroke.
- No auto-send; LinkedIn and WhatsApp remain copy-only.
- Gmail and Google mutations require explicit confirmation.
- No raw JSON or raw Markdown reaches the primary UI.

Phase 51C must add an automated test path for these contracts because no relevant registered test suite exists today. It must also run the four repository-required quality commands.

## 21. Deferred Decisions

The following remain implementation decisions and are not authority ambiguities:

- exact migration IDs, table names, indexes, constraints, and SQLite-safe protected-reference technique;
- exact actor representation until a multi-user authentication model exists;
- whether Decision Presentation is derived, cached, or persisted after a staleness/version policy is approved;
- provider-specific external idempotency and uncertain-outcome reconciliation details;
- the final crosswalk for ambiguous initial lifecycle seeds;
- exact archival and retention policy for closed BattleFields and mapping issues;
- exact read-adapter activation mechanism and operational feature switches.

These decisions must not weaken the locked identity, authority, no-guess mapping, confirmation, or non-destructive requirements.

## 22. Conceptual and Non-Executable Disclaimer

All fields, types, routes, relationships, state machines, and migration steps in this document are conceptual and non-executable. They are acceptance inputs for Phase 51C, not SQL, application code, runtime schemas, or evidence that a migration has run. Phase 51C must re-inspect the current SQLite schema and implementation boundaries and produce guarded, additive, idempotent changes using repository conventions.
