# InoLead Current Project Status

This file is the current operational documentation entry point for InoLead.

## BattleFields v2 — Phase 51A

Phase 51A establishes the coordinated BattleFields v2 documentation foundation only.

- BattleFields is the approved target architecture: `Lead + Company + existing Opportunity`.
- No runtime BattleField migration, database schema, backend API, frontend component, route redirect, navigation change, or other runtime behavior was implemented in Phase 51A.
- Existing pages and page-state routes remain active.
- Meetings, Proposals, Conversations, Emails, Audit, and Dashboard remain in their current implementation state until later phases adapt or redirect them safely.
- The existing `communication_events` model remains the current Timeline source of truth and intended additive extension point.
- Existing `opportunities`, `opportunity_leads`, meetings, `sales_artifacts`, `artifact_versions`, Content Quality, and provider-routing code remain compatibility inputs, not proof that BattleFields is implemented.
- AWS Bedrock remains reserved/pending and must not be the only provider for a workflow until access and runtime compatibility are verified.
- All existing data, AI-execution, confirmation, channel, Content Quality, provider secrecy, `WebAdress`, and source-archive safety rules continue.

The next recommended phase is BattleFields architecture and migration design/implementation. It must begin by inspecting current Opportunities and Opportunity links, communication events, meetings, sales artifacts and versions, Content Quality schemas/repositories/services, provider routing, route compatibility, and the current SQLite migration runner. Before implementation, it must define how target BattleField lifecycle becomes engagement-state authority while existing `opportunities.stage` remains readable without creating dual unsynchronized truth.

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
