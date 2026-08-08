# InoLead Engagement Workflow Specification — BattleFields v2

Status: approved target workflow and logical data architecture, refined by the Phase 51B contract in `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`. Current runtime truth remains defined by source code and quality reports.

## 1. BattleField Identity Using the Existing Opportunity

A BattleField represents one operational engagement:

`Lead + Company + Opportunity`

The intended logical uniqueness contract is:

`UNIQUE(lead_id, company_id, opportunity_id)`

`lead_id`, `company_id`, and `opportunity_id` are all required. `opportunity_id` references the existing `opportunities` table, the Opportunity must belong to the Company, and `opportunity_leads` must explicitly relate the Lead to that Opportunity. BattleField identity must not duplicate `opportunity_name`, `opportunity_type`, or create a parallel Opportunity record. A Lead without a valid Company or Opportunity is routed to explicit Opportunity creation or Needs Mapping; no incomplete BattleField with a nullable Company or Opportunity is created.

A new conversation for the same triple appends events to the existing BattleField. A materially different Opportunity creates a new BattleField even when Lead and Company remain unchanged.

## 2. Lifecycle State Machine

The target BattleField lifecycle is:

1. `Preparing`
2. `Ready for Outreach`
3. `Outreach Drafted`
4. `Sent`
5. `Awaiting Reply`
6. `Reply Received`
7. `Meeting Proposed`
8. `Meeting Scheduled`
9. `Meeting Held`
10. `Follow-up`
11. `Proposal Drafted`
12. `Proposal Sent`
13. `Negotiation`
14. `Won`
15. `Lost`
16. `Nurture`

These are operational lifecycle states, not decorative labels. Backward transitions are allowed when explicitly confirmed and logged. `Won`, `Lost`, and `Nurture` may be reopened only through explicit user action. A materially different Opportunity should normally create a new BattleField rather than reopen an unrelated engagement.

The sequence describes the typical direction, not a requirement to visit every state. Valid skips or backward moves must still follow the confirmation and audit rules.

## 3. Stage Transition Rules

> Inference-driven stage transitions are forbidden.

A stage may change only:

- after confirmation of a Suggested Stage Action Request; or
- as the deterministic consequence of the same explicit user-confirmed action.

Confirming a Gmail send may set the lifecycle stage to `Sent` without a second confirmation because the transition is a declared deterministic consequence of the confirmed send. Positive sentiment may only suggest `Reply Received`, `Meeting Proposed`, `Follow-up`, `Nurture`, or another relevant stage. A calendar time passing never changes a meeting to `Meeting Held`. A confidence score never changes stage. AI sentiment never marks an Opportunity as `Lost` automatically.

Every stage change creates a readable Timeline event containing previous stage, new stage, actor, timestamp, source action, and reason.

The current `deriveEngagementLifecycle()` output is a deterministic, read-only signal. It may generate a Stage Suggestion but never mutates the authoritative BattleField lifecycle. Confirmation and any edited/different stage selection proceed through the Action Request state machine defined by the Phase 51B architecture contract.

## 4. Meeting Readiness Sub-State

Meeting Preparation is not a lifecycle stage. While the BattleField is `Meeting Scheduled`, it maintains a readiness track:

- `Brief not started`
- `Brief drafted`
- `Brief reviewed`
- `Ready`

Readiness may inform cards and queue items but never silently changes the main lifecycle stage.

## 5. Post-Meeting Readiness

After `Meeting Held`, related workflow readiness is tracked separately:

- `Summary needed`
- `Summary drafted`
- `Summary reviewed`
- `Follow-up needed`
- `Follow-up drafted`
- `Follow-up sent`
- `Proposal recommended`
- `Proposal drafted`
- `Proposal sent`

Each readiness change is attributable. It may suggest a lifecycle transition but does not silently perform one.

## 6. Unified Timeline Event Categories

The BattleField Timeline is one chronological stream with typed events for:

- user-to-agent messages;
- agent responses;
- outbound email;
- outbound LinkedIn copy/manual-send;
- outbound WhatsApp copy/manual-send;
- inbound replies;
- meeting proposals, scheduled meetings, held meetings, briefs, and summaries;
- proposal artifacts and commercial handoffs;
- stage changes;
- CRM data changes;
- Action Requests and their outcomes;
- follow-up due events;
- account-coordination warnings;
- Content Quality results.

Each event has a readable type, actor or source, timestamp, status, relevant entity references, and safe presentation payload. Serialized fields use `*_json TEXT` naming when persisted in SQLite. Raw payloads are not rendered as primary UI content.

## 7. Existing `communication_events` as the Additive Extension Point

The current `communication_events` table is the source of truth for the communication Timeline. It already records drafts, sends, replies, follow-ups, handoffs, and meeting-related events, with `metadata_json TEXT` for additive metadata.

BattleFields extend this model additively. Phase 51B approves nullable first-class `battlefield_id`, `artifact_id`, and `action_request_id` references for future implementation. It does not approve duplicate `opportunity_id`, `meeting_id`, or `content_quality_check_id` authority on communication events: Opportunity is obtained from BattleField identity, meetings retain the existing `meeting_source_events` relation, and Content Quality retains its entity/content relationship. Compatibility hints may remain in `metadata_json`. This specification does not define a second authoritative Timeline table.

Existing communication events must remain readable. Ambiguous backfill mappings must be surfaced through a reviewable Needs Mapping workflow instead of guessed or discarded.

## 8. Logical Artifact and Artifact Version Model

The current repository already has `sales_artifacts`, `artifact_versions`, and `artifact_exports`. They remain the Artifact, version, and export authorities and must be extended additively. A competing Artifact, Proposal, Artifact Version, or export-history table must not be introduced solely for BattleFields.

An Artifact conceptually includes BattleField and entity references, artifact type, title, channel, language, tone, content format, current version reference, workflow status, latest Content Quality reference or cached status, and timestamps.

An Artifact Version conceptually records:

- artifact reference;
- version number;
- creation time;
- creator;
- model, when AI-generated;
- trigger reason;
- user instruction;
- parent version;
- content format and content;
- quality state.

Every edit and regeneration creates a new version. Rollback creates another version derived from historical content and never deletes version history.

Conceptual format values are `plain_text`, `structured_blocks`, `rich_text`, and compatibility-only `markdown_legacy`. Preferred defaults are `plain_text` or `structured_blocks` by artifact type. Raw Markdown is not displayed to the user.

## 9. Action Request Lifecycle

Action Requests separate a conversational proposal from a stored-data mutation.

A target lifecycle is:

1. `proposed` — the agent or workflow presents the exact change.
2. `edited` — the user changes the proposed value or selects a different action.
3. `confirmed` — the user authorizes the concrete action.
4. `executing` — the confirmed local or external operation is in progress where relevant.
5. `completed` — the operation succeeded and a Timeline event records the result.
6. `ignored` — the user dismissed the request without mutation.
7. `failed` — execution failed safely; retry requires a deliberate action.
8. `cancelled` — execution was cancelled before completion.

Read operations, analysis, questions, explicit draft requests, content comparison, and context inspection do not require confirmation.

Reversible local CRM changes use an Action Request Card with Confirm, Ignore, and Edit/Different controls. Delete, merge, broad reassignment, Lead/Company relationship changes, Opportunity move/merge, bulk mutations, Google Sheets push, Gmail send, Calendar/Meet mutation, and Docs/Slides/Drive mutation require strong confirmation.

Confirmation is replay-protected and idempotent. A confirmed request validates its current status and target, executes the approved payload once, records completion or safe failure, and creates a Timeline event. Repeated confirmation must return the recorded outcome or a conflict rather than execute twice.

## 10. Decision Presentation Typed Contract

Decision Presentation is a dedicated human-facing backend contract. The following is conceptual TypeScript, not implemented source:

```ts
interface DecisionPresentation {
  battlefieldId: number;
  whyLeadMatters: string;
  buyingSignals: Array<{ label: string; evidenceRefs: string[] }>;
  recommendedOffer: { title: string; rationale: string } | null;
  bestEntryAngle: string;
  risksAndObjections: Array<{ label: string; severity?: string; evidenceRefs: string[] }>;
  evidenceReferences: Array<{ id: string; title: string; sourceType: string }>;
  confidence: {
    label: string;
    factors: Array<{ name: string; assessment: string }>;
  };
  relationshipStrength: { label: string; rationale: string };
  nextBestAction: { label: string; rationale: string; dueAt?: string } | null;
  accountContext: string;
  relatedBattleFields: Array<{ battlefieldId: number; leadName: string; lifecycleStage: string }>;
  coordinationSuggestion: string | null;
}
```

The backend creates this model from the Intelligence Source Layer and evidence. The frontend must not parse Markdown, slice strings, run regex extraction, copy a report section, arbitrarily truncate a document, or expose provider output to build decision cards.

## 11. Confidence Factors

Confidence is informational and multi-factor. Potential factors include source quality, source count, cross-source agreement, freshness, extraction reliability, completeness, conflicts, deterministic validation, and AI uncertainty as only one factor.

This foundation defines no fixed thresholds or bands. Confidence must not automatically approve a record, advance a stage, trigger sending, trigger AI, finalize content, or rank queues through an undocumented formula. Exact bands and queue weights belong in a future Measurement and Ranking Specification grounded in real data.

## 12. Configurable Follow-Up Policy

Follow-up behavior is configurable per product policy and eventually per BattleField or organization. Deterministic due detection may create a due event. It does not generate content or change stage silently.

Any reply recorded for the BattleField stops the active no-reply sequence immediately. A user can deliberately restart or replace the follow-up plan.

AI follow-up generation requires either an explicit chat request or a confirmed `Generate Follow-up Draft` action. Background draft generation is prohibited.

## 13. Initial Default Follow-Up Sequence

The initial configurable default is:

1. Initial outreach through LinkedIn where appropriate.
2. Email follow-up after 3 days.
3. WhatsApp follow-up after 5 additional days when a verified number is available.
4. Stop immediately when any reply is recorded.

This is a default policy, not a hard product constraint. LinkedIn and WhatsApp remain copy-only; Gmail remains review-and-confirm before send.

## 14. Account Coordination and Verifiable Organization Mentions

Before generating outreach, the system should inspect other active BattleFields at the same Company and show an Account Coordination Card containing related Lead, active Opportunity, lifecycle stage, last relevant activity, next due action, overlap risk, and recommendation. A configurable cooldown may be displayed.

The user can wait, proceed, choose another Lead, or record a reason for proceeding. Coordination is advisory, not a hard block.

Organization mentions are allowed only when prior interaction is recorded and verifiable. The system must not produce unsupported claims such as “We are already working with...”, “Following our partnership with...”, or “As discussed with...” without supporting evidence.

## 15. Dashboard Queue Criteria

The target Dashboard includes explainable queues for replies needing attention, follow-ups due, meetings requiring preparation, proposals waiting for action, stalled opportunities, high-potential opportunities, and data quality blockers.

Criteria should use stored states, timestamps, due dates, readiness, unresolved Action Requests, Content Quality state, and evidence-backed signals. Every item opens the relevant BattleField and focuses the source event or action context.

This foundation does not define a fixed ranking formula, confidence threshold, or queue weight. Any later ranking model must be documented, inspectable, and validated against real data.

## 16. Migration Principles

> The schema in this foundation specification is conceptual and non-executable. The implementation phase must inspect the current SQLite schema and produce a guarded, additive, idempotent migration using the repository’s migration conventions.

The logical target is:

```text
BattleField
 ├── Existing Opportunity reference
 ├── Extended communication_events Timeline
 ├── Meetings
 ├── Artifacts
 │    └── Artifact Versions
 ├── Action Requests
 ├── Decision Presentation
 └── Content Quality references
```

Conceptual BattleField fields are:

- `id`
- `lead_id`
- `company_id`
- `opportunity_id`
- `lifecycle_stage`
- `language`
- `pinned`
- `closed_at`
- `close_reason`
- `created_at`
- `updated_at`

The target additive model may introduce `battlefields`, `action_requests`, Decision Presentation persistence if needed, and nullable references on `communication_events`. It may extend or adapt the existing `sales_artifacts` and `artifact_versions` tables rather than duplicate them. No table named in this paragraph is claimed to exist unless current source already defines it.

Implementation rules:

- use `schema_migrations` and repository conventions;
- use guarded table and column creation;
- make backfills idempotent;
- preserve all existing data and compatibility surfaces;
- never reset or destructively migrate SQLite;
- use `*_json TEXT` for serialized SQLite data and do not assume a native JSON column type;
- map only unambiguous records automatically;
- route ambiguous records to Needs Mapping;
- do not create executable migration SQL from this document.

## 17. Conceptual and Non-Executable Schema Disclaimer

All field lists, relationships, state names, and persistence options in this document are conceptual. They are acceptance inputs for a later architecture/migration phase, not SQL, ORM definitions, runtime contracts, or evidence that a migration has run.

The implementation phase must re-inspect the live source schema, migration order, repository boundaries, and existing data relationships before choosing exact tables, columns, constraints, backfills, adapters, and API contracts.

## 18. Existing Opportunity Stage Compatibility and Deferred Adapter Decision

The existing `opportunities.stage` remains readable and must be preserved. BattleField lifecycle is the intended target engagement-state authority. The system must not introduce two independent unsynchronized stage authorities.

Phase 51B locks the authority model: after controlled activation, `battlefields.lifecycle_stage` is the engagement-state authority; derived `engagementLifecycle` produces suggestions only; and `opportunities.stage` remains a readable legacy/commercial field. No automatic one-way or two-way synchronization is permitted. Phase 51C must implement a read compatibility adapter and conflict presentation without turning the two fields into unsynchronized co-authorities.

Until that strategy is implemented and validated, documents and UI must distinguish current Opportunity stage from target BattleField lifecycle and must not claim that either has been migrated.

Ambiguous identity, historical event, meeting, or Artifact relationships are never guessed. They use the durable Needs Mapping contract defined in `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`; first/latest-row selection and implicit Opportunity choice are prohibited.

## 19. Content Quality Integration

Content Quality is not Boolean. The authoritative current Content Quality record preserves:

- `passed`
- `warning`
- `blocked`
- `not_checked`
- issues;
- warnings;
- suggestions;
- blocked reasons;
- confidence;
- checked-by mode and audit metadata;
- explicit warning-override rules where applicable.

The target Artifact may reference the latest Content Quality check or cache its current status for display, but the existing `content_quality_checks` record remains authoritative. A cached status must be invalidated when content changes. Blocked content cannot be treated as approved; warning overrides remain explicit and attributable.

## 20. Language Behavior per BattleField

Each BattleField has an explicit working language. The default may derive from user preference or source context, but selecting or changing language is a deterministic UI action and never triggers AI by itself.

Draft requests identify output language deliberately. Evidence remains in its source language with references intact. Translations, bilingual variants, and localized tone are new Artifact Versions when generated or edited. English is the primary target UI language, while the presentation and layout architecture preserve future RTL behavior.

## 21. Direct Customer Offer and Outreach Derivation

For future Opportunities with an explicitly reviewed Direct Customer strategy, the approved target flow is:

```text
Industry Playbook + B3 + Company evidence
  → reviewed Company Transformation Map
  → explicit Initiative selection
  → existing Opportunity
  → Opportunity InoFit
  → versioned Transformation Proposal Artifact
  → Lead Entry InoFit
  → one Outreach Thesis
  → channel-specific Outreach Draft
```

The Company Transformation Map is an evidence-backed planning input; Company InoFit remains Company-level offer-selection authority. An Initiative is never an Opportunity until explicitly selected, and the existing `opportunities` row remains authoritative. Proposal content stays in `sales_artifacts` and `artifact_versions`; Outreach history stays in `communication_events`; Content Quality stays in `content_quality_checks`.

Proposal is upstream of new-strategy Outreach. An Outreach references one explicit Proposal version and one selected transformation thesis; it cannot independently invent the offer or list unrelated capabilities. P3 and Lead Entry InoFit may shape tone, channel, salutation, objection sensitivity, and CTA, but cannot invent Company need.

This contract applies only to a reviewed Direct Customer path. Partner/Reseller and Investor/Strategic paths remain separate. Unknown and legacy strategies remain review-required and are not inferred into Digital Transformation. The exact future authority is a strict versioned extension of the existing Opportunity, not a Lead/Company label or parallel Opportunity: compatibility signals may suggest a strategy, but only an explicit reviewed command may persist it. Full authority, versioning, evidence, compatibility, typed API, command-safety, and migration decisions are defined in `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md` and `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md`.
