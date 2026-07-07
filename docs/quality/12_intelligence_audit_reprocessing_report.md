# Phase 9: Intelligence Audit and Reprocessing Report

Date: 2026-06-28

## Scope

Phase 9 adds a deterministic audit layer over the account-based intelligence model and a guarded reprocessing queue. It does not redesign profile or lead-management UI, modify Google integrations, change Google Sheets compatibility, rename `WebAdress`, or overwrite existing intelligence automatically.

## Tables Added

- `intelligence_audit_runs`: immutable run history, scope, status, summaries, warnings, and errors.
- `intelligence_audit_items`: entity-level findings with severity, explanation, recommended action, safety flags, and resolution status.
- `reprocessing_jobs`: selected and explicitly configured remediation jobs.
- `reprocessing_job_items`: per-finding execution result, warnings, and errors.

Migration `2026-06-28-intelligence-audit-reprocessing-v1` is idempotent, additive, and transaction-wrapped. It does not delete, rename, or rewrite an existing intelligence table.

## Services Added

- `intelligenceAudit.service.ts`: orchestrates selected or full deterministic audits and produces run summaries.
- `leadAudit.service.ts`: validates lead identity, priority, company ownership, P3, scoped InoFit, evidence, follow-up state, legacy B3, message, and briefs.
- `companyAudit.service.ts`: validates account identity, contacts, company B3, company InoFit, pending matches, conflicting legacy B3, and briefs.
- `messageAudit.service.ts`: detects missing and weak messages separately using deterministic content checks.
- `briefAudit.service.ts`: detects missing, incomplete, and stale entity/meeting briefs.
- `reprocessing.service.ts`: executes only selected, mode-appropriate remediation.

Supporting repositories, request schemas, and routes were added under the existing backend architecture.

## Audit Categories

`OK`, `Needs Refresh`, `Missing Data`, `Needs Company Match`, `Needs B3`, `Needs Company InoFit`, `Needs Lead Entry InoFit`, `Needs Opportunity InoFit`, `Weak Message`, `Missing Message`, `Stale Brief`, `Conflicting Legacy B3`, `Needs Human Review`, `Skipped`, and `Failed`.

Each finding stores entity identity, severity, reason, recommended action, whether a safe fix exists, whether AI is required, whether user confirmation is required, source, metadata, status, and timestamps.

## Reprocessing Modes

- `audit_only`: writes audit records only. It does not change P3, B3, InoFit, messages, companies, or briefs.
- `safe_auto_fix`: permits deterministic brief refresh, message reclassification without text changes, evidence creation from an existing PDF source, deterministic follow-up-date repair, and acceptance of an existing pending company match only at high confidence.
- `review_required`: creates a human review queue and changes no intelligence content.
- `ai_refresh_selected`: requires selected audit items and an explicit run confirmation. Phase 9 records the approved review item but delegates content generation to the existing interactive intelligence workflow.
- `full_refresh_selected`: has the same selection and confirmation guard; no background mass overwrite is performed.

## APIs Added

- `POST /api/audit/intelligence/run`
- `GET /api/audit/intelligence/runs`
- `GET /api/audit/intelligence/runs/:id`
- `GET /api/audit/intelligence/items`
- `POST /api/audit/intelligence/items/:id/resolve`
- `POST /api/audit/intelligence/items/:id/ignore`
- `POST /api/reprocessing/jobs`
- `GET /api/reprocessing/jobs`
- `GET /api/reprocessing/jobs/:id`
- `POST /api/reprocessing/jobs/:id/run`
- `POST /api/reprocessing/jobs/:id/cancel`

The command-center response now includes a nullable `intelligence_audit_signal`. It appears only when the latest completed run contains unresolved high or critical findings.

## Safety Decisions

- Audit SQL is read-only except for the four Phase 9 audit/queue tables.
- Existing intelligence is never rewritten during an audit.
- AI/full refresh rejects an empty or all-record selection.
- AI/full refresh rejects execution without `confirm: true`.
- Medium or ambiguous company matches remain review items.
- Legacy lead-level B3 remains available and is only reported when it conflicts with company ownership.
- Missing source evidence is repaired only when an existing local PDF source is already present.
- Message safe-fix refreshes classification only; it never rewrites outreach text.

## Copied Database Validation

The live SQLite database was backed up using SQLite's backup API to `/tmp/inolead-phase9-audit.sqlite`. All Phase 9 data tests ran against that copy.

Observed source data:

- Leads: 59
- Companies: 38
- Opportunities: 0

Full audit result on the copied database:

- Audit findings: 367
- Missing/pending company matches: 2
- Companies needing B3: 38
- Companies needing Company InoFit: 37
- Weak messages: 37
- Missing required messages: 18
- Conflicting legacy B3 findings: 2

The SHA-256 fingerprint of P3, legacy B3, company B3, scoped InoFit, and lead message content was identical before and after `audit_only`. Lead and company counts also remained 59 and 38.

Additional fixtures and guarded-flow checks confirmed:

- a brief with an empty source hash is detected as `Stale Brief`;
- selected `safe_auto_fix` refreshes deterministic briefs successfully;
- `review_required` leaves the item in a human review state;
- selected AI refresh is rejected without explicit confirmation;
- no AI provider is invoked during `audit_only` or `safe_auto_fix`.

An ephemeral HTTP listener smoke test was blocked by the execution sandbox with `listen EPERM`. Route compilation and the underlying route services/repositories were validated; the existing application listener was not modified for this test.

## Commands and Results

- `npm run lint:structure`: PASS
- `npm run typecheck`: PASS
- `npm run check`: PASS
- `npm run build`: PASS

Backend TypeScript compilation and frontend production build both completed successfully.

## Known Risks

- Deterministic message review intentionally favors explainable heuristics and can produce false positives for unusual writing styles.
- A missing source hash is treated as stale even when older content is otherwise still usable.
- Company records with no related lead require explicit human confirmation because company-only intent was not captured by the legacy schema.
- The current dataset contains no opportunities, so opportunity audit behavior was validated structurally rather than against a production opportunity record.

## Deliberately Deferred

- Bulk or background AI regeneration.
- Automatic P3, company B3, InoFit, or outreach replacement.
- Automatic resolution of medium-confidence company matches.
- Full audit/reprocessing UI and profile redesign.
- Lead Profile, Company Profile, and All Leads redesign.
- Changes to Google OAuth, Sheets, Calendar, Meet, Gmail, or `WebAdress` compatibility.
