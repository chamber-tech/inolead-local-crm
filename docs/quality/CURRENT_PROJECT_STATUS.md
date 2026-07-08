# InoLead Current Project Status

This file is the current operational documentation entry point for InoLead.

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

## Required Commands For Implementation Phases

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
