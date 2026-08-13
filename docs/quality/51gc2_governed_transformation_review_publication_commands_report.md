# Phase 51G-C2 — Governed Transformation Review & Publication Commands

## Status and Identity

- Date: 2026-08-13
- Status: **PASS**
- Branch: `feat/phase51gc2-governed-transformation-governance-commands`
- Starting SHA: `3c71f86ce31cba65271c1972dd6dd0c529288bea`
- Scope: backend-only deterministic governance commands over existing authorities

## Objective and Scope

C2 implements only eight approved local governance commands: Commercial Strategy review, Company Industry Classification review, Capability Library publish/deprecate, Industry Playbook publish/deprecate, Transformation Map review, and Map archive. It adds typed POST routes, strict confirmation envelopes, actor attribution, CAS, stable idempotency, atomic local transactions, existing command-audit reuse, deterministic Map quality, sanitized errors, immutable version behavior, and disposable tests.

It does not implement Initiative promotion, InoFit adoption/materialization, Proposal or Outreach generation, AI drafting, Decision Presentation, Transformation UI, or any external executor.

## Files Created

- `backend/src/db/repositories/digitalTransformationGovernance.store.ts`
- `backend/src/routes/digitalTransformationGovernance.routes.ts`
- `backend/src/schemas/digitalTransformationGovernance.schemas.ts`
- `backend/src/services/digitalTransformationGovernance.commands.ts`
- `backend/src/tests/digitalTransformationGovernanceCommands.test.ts`
- `docs/quality/51gc2_governed_transformation_review_publication_commands_report.md`

## Files Changed

- `backend/src/app.ts` — registers the supplied-database governance router under `/api`
- `backend/src/utils/errors.ts` — excludes typed C2 errors from unrelated DB-backed error logging while retaining generic logging
- `backend/package.json` and root `package.json` — add the focused C2 test command
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Deliberately Unchanged

- `backend/src/db.ts`
- both issued Digital Transformation migrations
- `backend/src/db/battlefieldsCommandSafetyMigration.ts`
- every schema migration and `schema_migrations`
- authoritative SQLite schema and data
- all frontend files, including `frontend/src/pages/legacy-pages.tsx`
- provider routing, prompts, clients, credentials, and external integrations
- Opportunity Stage, BattleField lifecycle, Action Requests, attempts, BattleFields, and Communication Events
- `WebAdress`, Git history, and remote state

## Source and Reports Inspected

All mandatory project, v2/v3, BattleFields, Digital Transformation architecture/data-contract documents, Current Status, Quality Index, C1 report, and BI-R2 report were read fresh. Application registration, error handling, actor normalization, BattleField commands and command-safety store/migration, Content Quality repository/migration, C1 Store/Service/Router/models/tests, both issued Digital Transformation migrations, route schemas, and relevant fixtures were inspected. `.env`, `.env.local`, credentials, tokens, and provider secrets were not inspected.

## Command Envelope, Confirmation, and Actor Attribution

Every route accepts only bounded Zod fields: `idempotencyKey`, typed actor, exact confirmation, typed `expectedState`, allowlisted payload, and bounded human reason. Raw SQL, persistence JSON, arbitrary metadata, provider payloads, and hidden fields are rejected.

Exact confirmation levels are enforced: Strategy, Classification, Map review, and Map archive require `one_click`; Capability and Playbook publish/deprecate require `strong`. Missing confirmation returns `CONFIRMATION_REQUIRED`; a wrong level returns `CONFIRMATION_LEVEL_MISMATCH`. Actor normalization reuses the existing BattleField actor contract. Correlation ID is retained for attribution but excluded from canonical retry equality.

## Audit, Idempotency, and Atomicity

`battlefield_command_audit` remains the single command audit/idempotency authority. The canonical command includes command type, exact route scope, normalized actor identity, confirmation level, expected state, payload, and reason. Audit is checked before current state.

Same key and same canonical command returns the recorded deterministic receipt with `replayed: true` and no mutation. Same key with a changed payload, route scope, actor, or command returns `409 IDEMPOTENCY_CONFLICT`. Domain writes and completed audit share one supplied-database SQLite transaction. No durable executing state or external executor exists.

The final corrective pass makes the audit lookup the first authoritative operation inside every command transaction. No current domain state or publication content is read before that lookup. Matching Strategy, Classification, Capability publish/deprecate, Playbook publish/deprecate, Map review, and Map archive retries therefore replay even after the corresponding authority, lifecycle, pointer, or row version has advanced. Matching blocked Map replay returns the recorded blocked receipt internally and preserves external `422 MAP_QUALITY_BLOCKED`, with zero new Quality, audit, or Map mutation. This prevents same-key retry/race paths from leaking SQLite unique-constraint or SQL errors.

## Eight POST Routes and Results

1. `POST /api/digital-transformation/opportunities/:opportunityId/commercial-strategy/review` appends a reviewed immutable Strategy Version, supports reviewed `unknown`, and CAS-switches the current authority.
2. `POST /api/digital-transformation/companies/:companyId/industry-classification/review` appends an immutable reviewed known or null/unknown Classification and references exact `industry_taxonomy.id`.
3. `POST /api/digital-transformation/capability-library/versions/:versionId/publish` validates the 12 exact keys and typed definitions, exact replacement, then atomically deprecates the prior active version and activates the draft.
4. `POST /api/digital-transformation/capability-library/versions/:versionId/deprecate` transitions only the exact active version and permits zero active versions.
5. `POST /api/digital-transformation/playbooks/:versionId/publish` validates exact Industry, active Library, same-Library Capability links, typed persistence, and exact Industry-scoped replacement.
6. `POST /api/digital-transformation/playbooks/:versionId/deprecate` transitions only the exact Industry-scoped active version while preserving history.
7. `POST /api/digital-transformation/companies/:companyId/transformation-maps/:versionId/review` validates exact sources, records deterministic Content Quality, and either blocks safely or atomically supersedes/reviews/switches the pointer.
8. `POST /api/digital-transformation/companies/:companyId/transformation-maps/:versionId/archive` archives only an exact draft or superseded version and never moves or guesses the current pointer.

Capability and Playbook publication perform all authoritative target, draft lifecycle, row-version, active/replacement, typed persistence, approved Capability-key, Industry, active Library, and exact relational checks inside the same transaction as lifecycle mutation and audit. Invalid path identifiers are sanitized as `400 INVALID_IDENTIFIER`; body validation retains existing Zod/API behavior.

## Map Quality and Existing Content Quality Authority

Map review uses the existing `content_quality_checks` table inside the same transaction. The deterministic content hash covers typed Map presentation, Initiative capability references, and bounded Claim/Evidence snapshots. Checks cover source-chain validity, non-empty Initiative title/rationale, typed Claims, required Evidence for fact/inference, complete bounded snapshots, cross-Map relationships, and cross-Library references. A missing live Evidence FK with a sufficient immutable snapshot is warning-only.

Every non-null Claim-to-Initiative relation is independently validated: the Initiative must exist and both Claim and Initiative must belong to the exact target Map Version. Every actual Initiative Capability link requires an existing exact-Map Initiative, an exact target `map_version_id`, the target Capability Library ID, an existing Capability Definition, and that Definition's exact target Library. Broken links are blockers; an Initiative with no link is not automatically blocked.

Unsupported ROI/NLP/commercial heuristics are not invented. Status remains non-Boolean: blocker means `blocked`; warning without blocker means `warning`; otherwise `passed`. Checked-by is `deterministic`.

Blocked review commits exactly one blocked check and one `MAP_REVIEW_BLOCKED` audit while leaving lifecycle and pointer untouched, then returns sanitized `422 MAP_QUALITY_BLOCKED`. Idempotent replay returns the same blocked outcome without duplicate records. Passed/warning review records quality, supersedes the exact prior current reviewed version, reviews the draft, updates reviewer/time/row version, CAS-switches the aggregate pointer once, and records the audit.

## Safety and Side-Effect Decisions

- No schema, table, column, index, trigger, migration, or migration marker was added.
- The authoritative database was not a test target and received no C2 mutation.
- No provider or AI call occurred.
- No Google, Gmail, Calendar, Meet, Docs, Slides, Drive, Sheets, LinkedIn, WhatsApp, or other external mutation occurred.
- No Action Request, Action Request attempt, fake BattleField, Communication Event, Opportunity, Initiative promotion, InoFit, Proposal, or Outreach was created.
- No Opportunity Stage or BattleField lifecycle changed.
- All tests used disposable SQLite files under OS temporary storage.

## Focused Test Result

`npm run test:digital-transformation:governance-commands`: **PASS — 15/15** composite service, HTTP, transaction-first idempotency, replay-after-state-advance, confirmation, CAS, publication atomicity, immutability, cross-Map Claim and broken Capability-link blocking, quality, archive, error logging, and static-boundary cases.

## Regression Results

| Suite | Result |
| --- | --- |
| C1 runtime read | PASS — 13/13 |
| Data foundation | PASS — 6/6 |
| Corrective remediation | PASS — 4/4 |
| Post-application audit | PASS — 10/10 |
| Startup registration | PASS — 4/4 |
| New BattleField Intake | PASS — backend 6/6, frontend 5/5 |
| Entity Context | PASS — backend 4/4, frontend 5/5 |
| Directory | PASS — backend 4/4, frontend 4/4 |
| Today | PASS — backend 3/3, frontend 3/3 |
| IA convergence | PASS — 4/4 |
| BattleFields | PASS — 6/6 |
| BattleFields legacy validation | PASS — 12/12 |
| BattleFields commands | PASS — 6/6 |
| BattleFields review | PASS — backend 3/3, frontend 2/2 |
| BattleFields workspace | PASS — backend 6/6, frontend 4/4 |
| BattleFields chat UI | PASS — backend 6/6, frontend combined 8/8 |

## Mandatory Checks

- `npm run lint:structure`: PASS
- `npm run typecheck`: PASS
- `npm run check`: PASS
- `npm run build`: PASS
- `npm run build --workspace backend`: PASS
- `git diff --check`: PASS
- report trailing-whitespace scan: PASS, no output

## Known Risks

- Production governed state may remain intentionally sparse until a human makes real governance decisions.
- Deterministic Map quality covers structural/source-contract checks only; speculative ROI, Company-fact misuse, capability dumping, and commercial correctness heuristics remain deliberately absent.
- Audit receipts are deterministic compact outcomes because the existing audit table has no arbitrary result JSON. Callers refresh presentation through C1 GET routes.
- The known 15 historical FK violations remain separate debt and were neither repaired nor modified.

## Deferred Work and Next Phase

Initiative promotion, Opportunity creation from Initiative, InoFit adoption/materialization, Proposal generation, Outreach generation, AI drafting, Transformation UI, and Decision Presentation remain unimplemented. Phase 51G-C is not complete as a whole.

The recommended next phase is **Phase 51G-C3 — Explicit Initiative Promotion & Governed Adoption Foundation**.

## Final Status

Phase 51G-C2 is **PASS**. It introduces the eight approved deterministic backend governance commands with no schema change, authoritative mutation, frontend change, provider/AI change, external mutation, Stage side effect, Action Request, or Timeline event. No commit or push was performed.
