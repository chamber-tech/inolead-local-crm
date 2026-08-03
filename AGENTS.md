# InoLead Agent Rules v2

This repository is the local-first InoLead Agentic Sales Workspace.

The target operational unit is the BattleField:

`Lead + Company + Opportunity`

BattleFields is the approved v2 target architecture. It is not necessarily fully implemented. Always inspect current source and current quality reports before claiming implementation status.

## Mandatory Reading Order

Before making any change:

1. Read `AGENTS.md`.
2. Read `docs/PROJECT_INSTRUCTIONS.md`.
3. Read `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`.
4. Read `docs/INOLEAD_PRODUCT_VISION_V2.md`.
5. Read `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`.
6. Read `docs/INOLEAD_UI_UX_SYSTEM_V2.md`.
7. Read `docs/quality/CURRENT_PROJECT_STATUS.md`.
8. Read `docs/quality/QUALITY_REPORTS_INDEX.md`.
9. Read the latest relevant report under `docs/quality/` and any relevant archived report under `docs/quality/archive/phase-reports/`.
10. Inspect the current source code before assuming that any phase, route, migration, component, or workflow is complete.

## Non-Negotiable Safety Rules

These rules are absolute:

- Never rename `WebAdress`.
- Never reset, delete, or destructively migrate SQLite data.
- Use additive, guarded, and idempotent migrations only.
- Do not inspect, print, copy, summarize, expose, or commit `.env`, `.env.local`, credentials, API keys, or tokens.
- Never expose tokens or secrets to the frontend.
- Do not add new behavior to `frontend/src/pages/legacy-pages.tsx`.
- Do not execute AI implicitly.
- No AI on page load.
- No AI on every keystroke.
- No AI merely because a component mounted, a field changed, a drawer opened, or a Timeline was viewed.
- AI may run only after an explicit user request, a user-confirmed workflow action, or a separately enabled, narrowly scoped, explicitly approved bounded automation.
- No auto-send.
- LinkedIn and WhatsApp remain copy-only.
- Gmail and Google Calendar, Meet, Docs, Slides, Drive, and Google Sheets mutations require explicit confirmation.
- Inference-driven stage transitions are forbidden.
- Stage changes require confirmation through a Suggested Stage Action Card or must be the deterministic result of the same explicit confirmed action.
- No silent draft generation.
- No silent content overwrite.
- Every AI-generated or user-edited artifact must be reviewable, editable, and versioned.
- Rollback creates a new version; it does not delete history.
- Generated content must use the Content Quality Gate where applicable.
- No raw JSON, `[object Object]`, raw Markdown, or unrendered backend payloads in the UI.
- Decision Presentation data must come from a typed backend contract, never frontend parsing, slicing, regex extraction, or arbitrary truncation of intelligence reports.
- Confidence is informational and must not automatically approve, send, transition, overwrite, or finalize.
- Preserve current provider routing. Do not make AWS Bedrock the sole provider while it remains reserved/pending.
- Respect `.gitignore`.
- Never package `.env.local`, SQLite data, WAL/SHM files, `backend/data`, uploads, `node_modules`, `dist`, `.DS_Store`, `__MACOSX`, coverage, or runtime/generated files in source archives.

## BattleField Rules

- A BattleField references one Lead, one Company, and one existing Opportunity.
- The intended logical identity is `lead_id + company_id + opportunity_id`.
- A new conversation for the same combination adds Timeline events; it does not create a new BattleField.
- A materially different Opportunity creates a new BattleField.
- The existing `communication_events` model remains the current Timeline source of truth and the intended additive extension point.
- Do not introduce a competing authoritative Timeline without an explicit architecture change.
- Meetings, Proposals, Email activity, AI chat, system actions, and Action Requests are target BattleField Timeline capabilities.
- BattleField lifecycle is the target engagement-state authority, but migration must preserve existing Opportunity-stage compatibility and prevent dual unsynchronized truth.

## Intelligence Output Rules

Maintain two output layers:

1. Intelligence Source Layer for backend pipelines, evidence, P3, B3, InoFit, and regeneration context.
2. Decision Presentation Model for human-facing structured fields and native UI components.

The Decision Presentation Model may use the Intelligence Source Layer as input, but it must be produced by a dedicated typed backend contract.

Never create decision cards by clipping reports or parsing Markdown in the frontend.

## Confirmation Rules

- Read and analysis: immediate.
- Explicitly requested draft generation: immediate, but remains draft.
- Local data mutation: one-click Action Request Card.
- Suggested stage change: Confirm, Ignore, or choose a different stage.
- Delete, merge, broad reassignment, relationship changes, and bulk mutations: strong confirmation.
- Gmail send: Review & Send, then explicit confirmation.
- LinkedIn and WhatsApp: copy-only plus manual Mark as Sent.
- Google Calendar, Meet, Docs, Slides, Drive, and Sheets mutations: explicit confirmation.

Avoid modal fatigue, but never remove confirmation where required.

## Artifact Rules

- Every artifact is versioned.
- Every edit creates a new version.
- Every regeneration creates a new version.
- Previous versions remain accessible.
- Rollback creates another version based on historical content.
- Content Quality status is not a Boolean. Preserve `passed`, `warning`, `blocked`, and `not_checked`.
- Raw Markdown must not be displayed in the UI.

## Migration Rules

- Documentation schemas are conceptual until implemented.
- Inspect current SQLite schema before writing a migration.
- Use the repository migration runner and `schema_migrations`.
- Guard every additive column or table operation.
- Backfills must be idempotent.
- Do not duplicate existing Opportunities.
- Preserve legacy tables, records, routes, and compatibility surfaces.
- Ambiguous records must go to a reviewable Needs Mapping workflow.
- Never claim migration completion without running the required commands and documenting verification.

## Required Commands

Every implementation or documentation phase must execute:

```bash
npm run lint:structure
npm run typecheck
npm run check
npm run build
```

Do not reuse command results from an earlier phase.

## Quality Reporting

Every phase must create or update a report under `docs/quality/` containing:

- scope;
- files changed;
- commands executed and exact results;
- source inspection;
- migration impact;
- compatibility and safety decisions;
- manual or visual verification where relevant;
- known risks;
- deferred work;
- alignment with the v2 architecture.

Update `docs/quality/CURRENT_PROJECT_STATUS.md` and `docs/quality/QUALITY_REPORTS_INDEX.md` when the project state or report index changes.

## Project-Only Usage

These rules apply only to the InoLead repository.

Do not treat these documents as global ChatGPT memory or apply them to unrelated projects.
