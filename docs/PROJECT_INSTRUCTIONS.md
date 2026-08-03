# InoLead Project Instructions

This file defines the mandatory reading order, document precedence, and phase requirements for the InoLead repository.

These instructions are project-scoped and must not be treated as general memory or applied to unrelated projects.

## 1. Mandatory Reading Order

Before making any change:

1. Read `AGENTS.md`.
2. Read this file: `docs/PROJECT_INSTRUCTIONS.md`.
3. Read `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`.
4. Read `docs/INOLEAD_PRODUCT_VISION_V2.md`.
5. Read `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`.
6. Read `docs/INOLEAD_UI_UX_SYSTEM_V2.md`.
7. Read `docs/quality/CURRENT_PROJECT_STATUS.md`.
8. Read `docs/quality/QUALITY_REPORTS_INDEX.md`.
9. Read the latest relevant report under `docs/quality/`.
10. Read relevant historical reports under `docs/quality/archive/phase-reports/`.
11. Inspect the current source code before assuming that a feature, migration, route, page, workflow, provider, or phase is complete.

## 2. Document Precedence

When documents appear to conflict, use this precedence:

1. `AGENTS.md` for absolute safety and operational constraints.
2. `docs/PROJECT_INSTRUCTIONS.md` for reading order and documentation governance.
3. `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md` for target workflow and logical data architecture.
4. `docs/INOLEAD_PRODUCT_VISION_V2.md` for product direction.
5. `docs/INOLEAD_UI_UX_SYSTEM_V2.md` for target UI and interaction behavior.
6. `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md` for repository architecture, history, APIs, migrations, and compatibility context.
7. `docs/quality/CURRENT_PROJECT_STATUS.md` for current implementation status.
8. The latest relevant quality report for validated implementation evidence.
9. Historical phase reports for implementation history.

Current source code remains the final evidence of what is actually implemented.

The v2 documents define target direction. They do not by themselves prove that v2 behavior exists in runtime code.

## 3. Current Architectural Direction

InoLead is evolving from a traditional local-first CRM into an Agentic Sales Workspace.

The target operational unit is the BattleField:

`Lead + Company + Opportunity`

The target BattleField experience includes:

- agentic chat as the primary workspace;
- a unified Timeline;
- editable and versioned artifacts;
- Action Request Cards;
- user-confirmed stage transitions;
- meeting, proposal, email, reply, and follow-up workflows inside the BattleField;
- a Dashboard that routes users to the next required action;
- three-zone navigation with System, BattleField History, and Settings.

BattleFields is a target architecture introduced incrementally.

Until implementation and QA reports explicitly mark a v2 capability complete:

- preserve legacy pages;
- preserve legacy routes;
- preserve legacy tables and data;
- preserve current integrations;
- do not remove compatibility behavior;
- do not claim planned functionality is implemented.

## 4. Non-Negotiable Constraints

- Never rename `WebAdress`.
- Never reset, delete, or destructively migrate SQLite data.
- Use additive, guarded, idempotent migrations only.
- Do not inspect, print, summarize, copy, expose, or commit `.env.local`, credentials, secrets, keys, or tokens.
- Do not expose secrets to frontend code.
- Do not add new behavior to `frontend/src/pages/legacy-pages.tsx`.
- No implicit AI execution.
- No AI on page load.
- No AI on every keystroke.
- No auto-send.
- LinkedIn and WhatsApp remain copy-only.
- Gmail and Google Calendar, Meet, Docs, Slides, Drive, and Sheets mutations require explicit confirmation.
- No inference-driven stage transitions.
- No silent content overwrite.
- No silent draft generation.
- Generated content must remain reviewable, editable, versioned, and quality-checkable.
- No raw JSON, `[object Object]`, raw Markdown, or unrendered payloads in the UI.
- Respect `.gitignore` and source archive hygiene.

See `AGENTS.md` for the complete operational rules.

## 5. Implementation and Documentation Phase Requirements

Every phase must:

1. Read the required documents and inspect relevant current source.
2. Limit changes to the approved phase scope.
3. Preserve local data and compatibility.
4. Execute:

```bash
npm run lint:structure
npm run typecheck
npm run check
npm run build
```

5. Record exact PASS or FAIL results. Do not reuse results from earlier phases.
6. Create or update a report under `docs/quality/`.
7. Update `docs/quality/CURRENT_PROJECT_STATUS.md` when implementation status changes.
8. Update `docs/quality/QUALITY_REPORTS_INDEX.md` when a report is added or renamed.
9. Include manual or visual QA when UI behavior changes.
10. Stop and report honestly if a required check fails.

## 6. Required Quality Report Content

Each phase report must include:

- phase identifier and date;
- objective and scope;
- files created;
- files changed;
- files deliberately not changed;
- source and report inspection;
- commands and exact results;
- migration impact;
- data compatibility;
- integration and provider impact;
- AI execution and confirmation impact;
- manual or visual verification;
- known risks;
- deferred items;
- next recommended phase.

A documentation-only phase still runs all four required commands.

## 7. BattleFields Documentation Status

The following files define the approved v2 target architecture:

- `docs/INOLEAD_PRODUCT_VISION_V2.md`
- `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`
- `docs/INOLEAD_UI_UX_SYSTEM_V2.md`

The Master Context must preserve the full v1 repository history and add a v2 Supersession Notice.

Do not replace the full Master Context with a short summary.

## 8. Provider Policy

AI providers are backend-only.

- Google/Gemini/Vertex remains available for search-heavy discovery, enrichment, grounding, and selected workflows.
- Azure OpenAI remains available for selected review, messaging, reasoning, B3, proposal, and quality workflows.
- AWS Bedrock remains reserved/pending and must not become the only provider for a workflow until access and runtime compatibility are verified.
- Provider credentials and secrets never reach the frontend.

## 9. Project-Only Usage

Do not save these instructions as general cross-project memory.

Use them only for the InoLead repository.
