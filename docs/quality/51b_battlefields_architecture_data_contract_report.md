# Phase 51B — BattleFields Architecture and Data Contract Report

## Phase ID

51B

## Date

2026-08-03

## Final Status

PASS — architecture/documentation phase complete. All four required repository commands passed with fresh Phase 51B results.

## Objective

Remove BattleFields identity, lifecycle-authority, Timeline, Artifact, Content Quality, confirmation, mapping, migration-order, and rollout ambiguity before any SQLite migration is written.

## Scope

This was a documentation and architecture phase only. It produced a repository-grounded contract and patched the existing v2 workflow, Master Context, current status, and report index. Phase 51C has not started.

## Files Created

- `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`
- `docs/quality/51b_battlefields_architecture_data_contract_report.md`

## Files Updated

- `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- all backend and frontend application source;
- migrations, database helpers, repositories, services, schemas, routes, and tests;
- `frontend/src/pages/legacy-pages.tsx`;
- package manifests and lockfiles;
- SQLite databases and WAL/SHM files;
- environment/runtime configuration, uploads, generated/runtime data, and source archives.

## Source Inspected

Inspection covered the current migration runner and schema migrations, including:

- `backend/src/db.ts`
- `backend/src/db/accountBasedMigration.ts`
- `backend/src/db/communicationEventsMigration.ts`
- `backend/src/db/meetingLifecycleMigration.ts`
- `backend/src/db/salesArtifactsMigration.ts`
- `backend/src/db/contentQualityChecksMigration.ts`

It also covered current Opportunity and Opportunity-link repositories/usages; communication-event repositories, routes, and event metadata behavior; `backend/src/services/engagementLifecycle.service.ts`; meeting repositories, services, routes, summaries, source-event relations, and mutation confirmation behavior; sales Artifact repositories/services/routes; Content Quality repositories, schemas, services, and routes; audit finding persistence and rerun behavior; backend route registration and validation conventions; and available test/package-script registration.

No relevant automated migration/lifecycle/Artifact/meeting/Content Quality test suite is registered in the current package scripts. This is recorded as a Phase 51C delivery risk and acceptance requirement.

## Quality Reports Inspected

- `docs/quality/51a_battlefields_documentation_foundation_report.md`
- `docs/quality/50d_audit_action_center_ux_triage_selection_safety_report.md`
- relevant archived account migration, intelligence audit/reprocessing, communication Timeline, Content Quality, meetings, proposal/Artifact, and provider-routing reports under `docs/quality/archive/phase-reports/`

The required current governance, v2 foundation, status, index, and Master Context documents were also read before changes.

## Current Schema Findings

- Existing `opportunities` owns commercial Opportunity data; Company is currently nullable in that legacy model.
- `opportunity_leads` is the explicit Lead/Opportunity relation.
- `communication_events` is Lead-scoped Timeline authority and has no BattleField reference today.
- `deriveEngagementLifecycle()` derives a chronology-aware operational signal from communication events and does not persist a BattleField stage.
- `sales_artifacts`, `artifact_versions`, and `artifact_exports` already exist.
- `content_quality_checks` already preserves four non-Boolean quality states and detailed findings.
- `meeting_source_events` already provides first-class meeting/event attribution.
- Current audit findings are run-owned and may be auto-resolved/reopened, making them unsuitable as durable mapping-resolution authority.
- No `battlefields` or `action_requests` runtime persistence exists.

## Identity Decisions

- BattleField identity is the required full triple `lead_id + company_id + opportunity_id`.
- The logical uniqueness contract is `UNIQUE(lead_id, company_id, opportunity_id)`.
- The existing Opportunity is referenced; name/type and other Opportunity-owned data are not duplicated as identity.
- Lead/Opportunity linkage and Opportunity/Company match are mandatory.
- Missing or conflicting identity data does not create an incomplete BattleField.
- Identity references must be protected from silent cascade deletion or detachment; exact SQLite implementation awaits Phase 51C inspection.

## Authority Decisions

- Current `communication_events` remains Timeline authority and its additive extension point.
- After controlled rollout, `battlefields.lifecycle_stage` is the sole BattleField engagement-state authority.
- Derived `engagementLifecycle` produces read-only suggestions and one-time seed evidence only.
- `opportunities.stage` remains readable legacy/commercial compatibility data; no automatic one-way or two-way synchronization is approved.
- Meeting readiness, post-meeting readiness, Opportunity commercial stage, and BattleField lifecycle remain distinct.

## Mapping Decisions

- Automatic mapping requires exactly one valid full triple supported by current relationships.
- First/latest-row selection, arbitrary `LIMIT 1`, name matching, Company guessing, and implicit Opportunity choice are prohibited.
- Ambiguous events, meetings, Artifacts, and related records remain readable but unmapped.
- Needs Mapping uses dedicated future durable persistence rather than audit-run findings. It may be surfaced in Audit & Data Quality through an adapter.
- Initial stage seeding reuses/adapts chronology-aware lifecycle logic, records evidence and provenance, and routes ambiguous interpretation to review.

## Artifact Decisions

- Existing `sales_artifacts`, `artifact_versions`, and `artifact_exports` remain authoritative and may be extended additively.
- No competing Artifact, Proposal, version, or export-history model is approved.
- Every edit, regeneration, and rollback creates a new version; rollback never deletes history.
- The Artifact/current-version update must be transactional in the future implementation.

## Content Quality Decisions

- `content_quality_checks` remains authoritative.
- `passed`, `warning`, `blocked`, and `not_checked` remain the valid state model; quality is not Boolean.
- Any Artifact cache is non-authoritative, linked/derivable from the applicable check, and invalidated on content/current-version changes.
- `blocked` is not send-ready; warning overrides remain explicit and attributable.

## Action Request Decisions

- Action Requests are the target mutation-confirmation mechanism with `proposed`, `edited`, `confirmed`, `executing`, `completed`, `ignored`, `failed`, and `cancelled` states.
- Confirmation levels are `none`, `one_click`, `strong`, and `external_mutation`, without allowing `none` to authorize mutation.
- Confirmation is compare-and-set, idempotent, replay-protected, attributable, and recorded on the Timeline.
- External service execution requires persisted attempts and safe uncertain-outcome reconciliation; blind retry is prohibited.

## API Contract Decisions

- Queries and commands are separated.
- A generic unrestricted Stage-changing `PATCH /api/battlefields/:id` is not approved.
- Identity validation occurs at the request boundary; mutation invariants and confirmation are enforced in the command service.
- Local mutation, Action Request status, and Timeline event share a transaction.
- Current runtime has a local trusted-user assumption; explicit actor recording is still required, while a future multi-user authorization model remains deferred.
- Decision Presentation is a typed backend projection and is never assembled through frontend report parsing.

## Migration-Order Decisions

The approved future sequence is guarded BattleField persistence, dedicated Needs Mapping persistence, Action Requests, approved nullable references, Artifact extensions, indexes, unambiguous backfill, chronology-aware lifecycle seeding, integrity/count validation, read adapters, and only then controlled write activation. Legacy pages/routes remain active and no UI redirect belongs to Phase 51C.

## Rollout Decisions

Rollout separates additive schema foundation, mapping dry-run, safe development-database validation, compatibility reads, controlled writes, and later UI integration. Migrations remain additive; new behavior can be disabled without deleting data; no rollback requires dropping tables or a destructive down migration.

## Command Results

Fresh commands were run on 2026-08-03 after the Phase 51B documentation changes:

| Command | Result | Exact outcome |
| --- | --- | --- |
| `npm run lint:structure` | PASS | Exit 0; `Structure lint passed.` |
| `npm run typecheck` | PASS | Exit 0; backend TypeScript `--noEmit` succeeded; frontend TypeScript and Vite production build succeeded; 1707 modules transformed. |
| `npm run check` | PASS | Exit 0; backend TypeScript `--noEmit` succeeded; frontend TypeScript and Vite production build succeeded; 1707 modules transformed. |
| `npm run build` | PASS | Exit 0; backend TypeScript build succeeded; frontend TypeScript and Vite production build succeeded; 1707 modules transformed. |

Additional documentation validation found no whitespace errors, executable SQL, implementation classes, route code, migrations, code-file changes, competing Timeline/Artifact authority, Boolean quality model, nullable BattleField Company/Opportunity identity, automatic stage synchronization, or guessing-based mapping contract.

## Safety and External Impact

- No runtime behavior changed.
- No migration was implemented or run.
- No SQLite schema or data changed.
- No external-service mutation occurred, including Google, Gmail, Calendar, Meet, Docs, Slides, Drive, Sheets, LinkedIn, or WhatsApp.
- No AI provider call was required.
- `.env` and `.env.local` were not inspected.
- No UI, repository, schema, route, package, or lockfile was changed.
- No source archive or runtime file was created.
- BattleFields remains target architecture, not implemented runtime behavior.

## Known Risks

- Current Opportunity Company and deletion semantics are weaker than the protected future BattleField identity and require careful SQLite-safe implementation design.
- Legacy records often lack explicit Opportunity attribution; mapping coverage may be materially lower than Lead-level event coverage.
- Current code includes first/latest Opportunity helpers valid for existing workflows but unsafe for BattleField mapping; Phase 51C must prevent accidental reuse.
- No registered automated test suite currently covers the required migration and contract behavior.
- External-service exactly-once behavior cannot rely on a SQLite transaction alone.
- The exact Stage seed for several derived engagement states remains deliberately reviewable.

## Deferred Work

- Exact schema/migration IDs, table names, indexes, protected foreign-key technique, and feature activation mechanism.
- Implementation of BattleFields, mapping issues, Action Requests, references, adapters, backfills, lifecycle seeds, repositories, routes, and tests.
- Decision Presentation persistence/cache and evidence-staleness policy.
- Multi-user actor/authentication/authorization model.
- Provider-specific external idempotency/reconciliation details.
- UI convergence, navigation changes, and redirects.

## Next Phase

Phase 51C — Additive Migration Implementation. It should implement only guarded/idempotent schema and compatibility foundations, deterministic backfill plus Needs Mapping, chronology-aware initial lifecycle seeds, safe read adapters and controlled commands, and the complete Phase 51B automated acceptance suite on a safe development database or explicit copy. It must not remove or redirect legacy UI.

## Final Sign-Off

Phase 51B is complete with PASS status. It was an architecture/documentation phase only. The BattleField identity and authority model are locked for implementation review, all required checks passed, and Phase 51C has not started.
