# InoLead Current Project Status

This file is the current operational documentation entry point for InoLead.

## BattleFields v2 — Phase 51B

Phase 51B establishes the BattleFields architecture and data contract only. Phase 51A remains the completed documentation foundation.

- The locked identity is the required full triple `Lead + Company + existing Opportunity`; the Lead/Opportunity link and Opportunity/Company match must be valid.
- Future `battlefields.lifecycle_stage` is the engagement-state authority after controlled activation. Current `deriveEngagementLifecycle()` produces suggestions only, and `opportunities.stage` remains a readable legacy/commercial field without automatic synchronization.
- `communication_events` remains the Timeline authority and intended additive extension point.
- Existing `sales_artifacts`, `artifact_versions`, and `artifact_exports` remain Artifact/version/export authorities. No parallel Artifact model is approved.
- `content_quality_checks` remains the non-Boolean Content Quality authority.
- Ambiguous identities and historical relationships use a dedicated durable Needs Mapping workflow; they are never assigned through first/latest-row selection or guessing.
- AI/workflow-proposed mutations use confirmed, idempotent, replay-protected Action Requests.
- No database schema or SQLite data changed. No migration ran. No repository, route, API, adapter, backfill, UI, redirect, or runtime behavior was added or changed.
- Existing pages and page-state routes remain active. Meetings, Proposals, Conversations, Emails, Audit, and Dashboard remain in their current implementation state.
- AWS Bedrock remains reserved/pending and must not be the only provider for a workflow until access and runtime compatibility are verified.
- All existing data, AI-execution, confirmation, channel, Content Quality, provider secrecy, `WebAdress`, and source-archive safety rules continue.

The next recommended phase is Phase 51C — Additive Migration Implementation. It must begin by re-inspecting the current migration runner and affected models, implement only guarded additive structures and compatibility adapters, dry-run deterministic mapping, test against a safe development database or explicit copy, leave ambiguous records unmapped and reviewable, keep legacy routes/pages active, and satisfy the Phase 51B acceptance contract. UI convergence and redirects are not part of Phase 51C.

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
