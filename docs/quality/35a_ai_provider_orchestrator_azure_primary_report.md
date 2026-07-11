# Phase 35A — AI Provider Orchestrator Verification & Azure Primary Routing

Date: 2026-07-09

## Scope

Validation-first review of the backend AI provider router, provider adapters, task policy, sanitized diagnostics, AI call sites, and safety boundaries. Minimal fixes align normal runtime routing with Azure-primary text/reasoning/review work, preserve Google for discovery and grounding, and reserve AWS without live invocation.

No UI redesign, migration, SQLite operation, Google mutation, or broad product behavior was added.

## Files Inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- `docs/quality/MASTER_PHASE_HISTORY.md`
- `docs/ai-provider-router.md`
- Relevant archived reports: `26_ai_provider_router_foundation_report.md`, `27_azure_content_quality_message_routing_report.md`, `27b_live_azure_provider_smoke_report.md`, `28_azure_proposal_b3_routing_report.md`, `29_aws_bedrock_reviewer_fallback_report.md`, and `29b_aws_bedrock_live_smoke_fix_report.md`
- `backend/src/config.ts`
- `backend/src/app.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/providers/googleProvider.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/services/ai/providers/awsBedrockProvider.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/aiClient.ts`
- `backend/src/scripts/aiProviderSmoke.ts`
- `backend/src/routes/aiProviders.routes.ts`
- Relevant automation, communication, meeting, proposal, Google integration, and frontend explicit-action call sites

## Files Changed

- `backend/src/config.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/services/ai/core.ts`
- `docs/ai-provider-router.md`
- `docs/quality/35a_ai_provider_orchestrator_azure_primary_report.md`

## Current Provider Routing Table

| Task | Normal runtime policy | Azure tier |
| --- | --- | --- |
| `lead_discovery` | Google only | N/A |
| `pdf_research` | Google only | N/A |
| `company_grounding` | Google only | N/A |
| `message_draft` | Azure, Google fallback | fast |
| `improve_message` | Azure, Google fallback | fast |
| `follow_up_message` | Azure, Google fallback | fast |
| `suggested_reply` | Azure, Google fallback | fast |
| `reply_analyzer` | Azure, Google fallback | structured |
| `content_quality_review` | Azure, Google fallback | structured |
| `classification_tagging` | Azure, Google fallback | structured |
| `b3_synthesis` | Azure, Google fallback | strong |
| `company_inofit` | Azure, Google fallback | strong |
| `lead_entry_inofit` | Azure, Google fallback | strong |
| `meeting_prep` | Azure, Google fallback | strong |
| `proposal_draft` | Azure, Google fallback | strong |
| `proposal_outline` | Azure, Google fallback | fast |
| `proposal_review` | Azure, Google fallback | strong |
| `next_best_action` | Azure, Google fallback | cheap/structured JSON |
| `b3_critique` | Azure, Google fallback | strong |
| `long_form_review` | Azure, Google fallback | strong |
| `generic_completion` | Azure, Google fallback | cheap |

The default mode is now `azure_first`. An explicit `google_only` environment setting still forces Google. Provider selection remains backend-only.

Existing call sites were made more precise: PDF automation uses `pdf_research`; follow-ups use `follow_up_message`; suggested responses use `suggested_reply`; and opportunity generation selects `company_inofit` or `lead_entry_inofit` from its reviewed scope.

## Azure Readiness Status — Sanitized

- Azure availability diagnostic: available.
- Required configuration-name gaps: none reported.
- Safe configured tier labels: fast, cheap, structured, and strong.
- Fast text smoke: passed through provider `azure` with safe label `azure:fast`.
- Structured review smoke: passed through provider `azure` with safe label `azure:structured`.
- No endpoint, key, deployment value, token, raw response, or account identifier was printed or recorded.

## Google / Vertex / Gemini Retained Responsibilities

- Google remains the only normal candidate for lead discovery, PDF research, company grounding, live search, and grounding-heavy enrichment.
- Google remains the fallback for Azure-routed tasks.
- The Google adapter remains the only provider declaring search capability.
- Search-enabled call sites were not moved to Azure.

## AWS Reserved / Pending Status

- The backend AWS adapter remains in source for future activation.
- AWS appears in no automatic task policy, including reviewer and critique tasks.
- `aws_first` is retained only as a compatibility mode name; current task policies still exclude AWS.
- No AWS smoke, control-plane lookup, metadata request, or runtime invocation was run in Phase 35A.
- AWS must remain reserved until account verification and Bedrock model/runtime access are confirmed.

## Smoke / Diagnostic Commands Run

| Command | Sanitized result |
| --- | --- |
| Backend `describeAiProviders()` diagnostic via `npx tsx` | PASS after sandbox IPC retry; mode `azure_first`; Google, Azure, and AWS configuration availability reported with safe labels only; policy contained no AWS candidates |
| `npm run ai:smoke -- --provider azure --task message_draft` | PASS; provider `azure`; safe label `azure:fast`; synthetic JSON response only |
| `npm run ai:smoke -- --provider azure --task content_quality_review` | PASS; provider `azure`; safe label `azure:structured`; synthetic JSON response only |

The initial in-sandbox `tsx` diagnostic could not create its local IPC pipe (`EPERM`). It was rerun outside the sandbox with the same sanitized diagnostic payload. This was an execution-environment restriction, not a provider failure.

## Required Command Results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

Frontend production builds transformed 1,694 modules. Backend TypeScript checks/build passed.

## Safety Verification

- Provider configuration and adapters remain under `backend/src`; no provider environment names were found in `frontend/src`.
- The diagnostics route returns only sanitized mode, availability, missing configuration names, safe provider/tier labels, capabilities, and task policy. It performs no model call.
- `.env.local` values were not inspected, printed, copied, summarized, or exposed.
- Azure deployment values remain backend-only environment/config values; code uses tier deployment names rather than hard-coded Azure model IDs.
- AI-generating workflows inspected remain behind explicit buttons/actions and return reviewable drafts. Page-load effects load local/API workspace state; they do not invoke AI generation. No keystroke-triggered AI path was found.
- LinkedIn and WhatsApp remain copy/manual workflows; no auto-send behavior was added.
- Gmail and Calendar/Meet mutation flows retain explicit confirmation controls. Docs/Slides/Drive creation was not enabled.
- Provider output remains parsed/normalized before product UI use; no provider raw-response rendering path was added.
- `WebAdress` was not renamed or changed.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No migration or SQLite reset/delete/destructive operation was added.
- No frontend files were changed.

## Known Risks

- Azure structured output uses JSON response mode and application parsing, not full arbitrary JSON-schema enforcement.
- The sanitized diagnostic reports that AWS configuration is present/available at adapter level even though AWS is intentionally excluded from runtime policy. Operators must use the task policy and this report as the readiness truth until a future explicit reserved-state field is added.
- `google_only` remains a supported explicit override and will intentionally bypass Azure.
- `company_grounding`, `proposal_outline`, `classification_tagging`, and `reply_analyzer` are policy-ready task names; not every task currently has a dedicated product call site.
- JSON repair still uses the established Google repair path only after malformed structured output; this preserves compatibility but can add a second provider call on malformed output.

## Deferred Items

- AWS account/model-access remediation and any AWS live verification.
- Re-enabling AWS in policy after explicit readiness confirmation.
- Full schema-bound structured output across providers.
- Dedicated product call sites for policy-ready tasks that are not yet separately invoked.
- Any frontend provider diagnostics/settings UI.
