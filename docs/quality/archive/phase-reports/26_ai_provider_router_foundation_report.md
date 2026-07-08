# Phase 23A - AI Provider Router Foundation Report

## Scope

- Added a backend-only AI Provider Router foundation for Google/Gemini/Vertex, Azure OpenAI, and AWS Bedrock.
- Preserved existing Google/Gemini/Vertex behavior as the safe default.
- Added Azure OpenAI adapter behind backend config and deployment env names.
- Added AWS Bedrock adapter shell with safe unavailable diagnostics because no Bedrock Runtime SDK dependency exists in this repo yet.
- Added backend-only provider health diagnostics.
- Added an optional provider smoke script that is never run on startup or build.
- Added internal provider-router documentation and env placeholders.

Out of scope: frontend UI redesign, frontend provider logic, live provider credential setup, Google integration changes, migrations, SQLite changes, and any switch of existing workflows to Azure/AWS by default.

## Source-Truth Preflight

Read before implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- latest relevant reports under `docs/quality/`
- `docs/quality/25g_content_quality_actions_and_message_improvement_report.md`
- `docs/quality/25f_companies_company_profile_b3_contact_discovery_report.md`
- `docs/quality/17b_content_quality_gate_foundation_report.md`
- Attached Phase 23A request text.

## Files Inspected

- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/aiClient.ts`
- `backend/src/config.ts`
- `backend/src/app.ts`
- `backend/src/server.ts`
- `backend/src/routes/contentQuality.routes.ts`
- `backend/src/services/contentQualityAiReview.service.ts`
- `backend/src/routes/companies.routes.ts`
- `backend/src/routes/automation.routes.ts`
- `backend/src/services/accountAutomation.service.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/briefs/*`
- `backend/src/services/systemHealth.service.ts`
- `package.json`
- `backend/package.json`
- `.env.example`

## Files Changed

- `.env.example`
- `package.json`
- `backend/package.json`
- `backend/src/app.ts`
- `backend/src/config.ts`
- `backend/src/routes/aiProviders.routes.ts`
- `backend/src/scripts/aiProviderSmoke.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/providers/googleProvider.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/services/ai/providers/awsBedrockProvider.ts`
- `docs/ai-provider-router.md`
- `docs/quality/26_ai_provider_router_foundation_report.md`

The worktree also contains uncommitted files from earlier 22D/22E/22F/22G phases; those were not reverted or treated as part of this phase.

## Current AI Facade Summary

- Existing product AI calls go through `backend/src/services/ai/aiClient.ts`, which re-exports functions from `backend/src/services/ai/core.ts`.
- Existing call sites include lead/PDF analysis, P3/B3/InoFit automation, selected outreach, follow-up generation, improve message, suggested response, meeting summary/follow-up drafts, and Content Quality AI Review.
- Before this phase, `core.ts` directly constructed `@google/genai` clients and used Gemini/Vertex for JSON generation.
- After this phase, `core.ts` still exposes the same exported functions, but the private `generateJson` path routes through `runAiTask(...)` with a task name.

## Provider Router Design

Added:

- `providerTypes.ts`: common provider names, task names, input/output contracts, and availability shape.
- `tasks.ts`: task-to-provider preference policy.
- `providerRouter.ts`: mode-aware provider selection, safe fallback, availability diagnostics, and normalized provider errors.

Common provider contract supports:

- `generateText(input)`
- optional `generateStructured(input)`
- `describeAvailability()`
- safe provider/model labels
- normalized output with text/provider/model label/usage/warnings

No raw provider SDK response is returned to frontend routes.

## Providers Implemented

Google provider:

- Keeps `@google/genai`.
- Preserves Gemini API key mode and Vertex ADC mode.
- Supports text, JSON-style structured output, and Google Search grounding.
- Retains quota and Google Cloud reauth friendly error behavior.

Azure OpenAI provider:

- Uses backend `fetch` against Azure OpenAI chat completions.
- Uses deployment env names only.
- Supports text generation and JSON-object response format.
- Normalizes errors and removes secret-like wording.
- Does not require Azure env vars for app startup.

AWS Bedrock provider:

- Adds a provider adapter shell and diagnostics.
- Reports configured region/model labels safely.
- Reports unavailable until Bedrock Runtime SDK dependency and request mapping are added.
- Does not require AWS env vars for app startup.

## Provider Availability Behavior

Default mode:

- `AI_PROVIDER_MODE=google_only`
- All existing live flows continue to route to Google/Gemini/Vertex.

Safe diagnostics run:

- `describeAiProviders()` returned `mode: google_only`.
- Google was available through the existing Vertex ADC mode.
- Azure was unavailable with missing env names only.
- AWS was unavailable with missing env names and missing SDK dependency note.

Backend-only endpoint:

- `GET /api/ai/providers/health`

This endpoint performs no paid model calls and returns no secrets.

## Task Routing Policy

Policy by task:

- `lead_discovery`: Google.
- `content_quality_review`: Azure, Google fallback.
- `message_draft`: Azure, Google fallback.
- `improve_message`: Azure, Google fallback.
- `reply_analyzer`: Azure, AWS, Google fallback.
- `next_best_action`: Azure, Google fallback.
- `b3_synthesis`: Azure, Google fallback.
- `proposal_draft`: Azure, AWS, Google fallback.
- `proposal_review`: AWS, Azure, Google fallback.
- `meeting_prep`: Azure, Google fallback.
- `long_form_review`: AWS, Google fallback.
- `generic_completion`: Google, Azure, AWS fallback.

Mode behavior:

- `google_only`: always Google.
- `azure_first`: Azure first where configured, then fallback.
- `aws_first`: AWS first where configured, then fallback.
- `multi_provider`: task policy order, but still one provider call per request.

No double-cost multi-provider production behavior was added.

## Config And Env Names

Added env names without values:

- `AI_PROVIDER_MODE`
- `AZURE_OPENAI_ENDPOINT`
- `AZURE_OPENAI_API_KEY`
- `AZURE_OPENAI_API_VERSION`
- `AZURE_OPENAI_DEPLOYMENT_FAST`
- `AZURE_OPENAI_DEPLOYMENT_STRUCTURED`
- `AZURE_OPENAI_DEPLOYMENT_STRONG`
- `AZURE_OPENAI_DEPLOYMENT_CHEAP`
- `AWS_REGION`
- `AWS_PROFILE`
- `AWS_BEDROCK_MODEL_FAST`
- `AWS_BEDROCK_MODEL_STRONG`
- `AWS_BEDROCK_MODEL_REVIEWER`

Existing Google env names remain unchanged:

- `GOOGLE_GENAI_USE_VERTEXAI`
- `GOOGLE_CLOUD_PROJECT`
- `GOOGLE_CLOUD_LOCATION`
- `GEMINI_API_KEY`

## Smoke Testing

No live paid provider smoke test was run.

Safe unavailable smoke tests were run:

- `npm run ai:smoke -- --provider aws --task proposal_review`
  - passed outside sandbox after `tsx` IPC permission issue in sandbox.
  - returned safe unavailable reasons only.
- `npm run ai:smoke -- --provider azure --task message_draft`
  - passed outside sandbox.
  - returned safe unavailable reasons only.

Safe diagnostics command run:

- `npx tsx -e "import { describeAiProviders } from './backend/src/services/ai/providerRouter'; console.log(JSON.stringify(describeAiProviders(), null, 2));"`
  - passed.
  - no model call.
  - no secret values printed.

## Command Results

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.

## Compatibility And Safety

- Existing `aiClient.ts` exports are unchanged.
- Existing AI-using routes still compile.
- Google/Gemini/Vertex remains the default live provider.
- Azure/AWS are not mandatory for app startup.
- No provider SDK calls were added to frontend.
- No frontend UI was changed for provider routing.
- No secrets are exposed to frontend.
- `.env.local` content was not inspected, printed, copied, or summarized.
- No AI runs on app startup, page load, or keystroke.
- No auto-send behavior was added.
- No Google integration behavior was changed beyond preserving the existing AI facade path.
- No migration was added.
- SQLite data was not reset, deleted, migrated, inspected, or copied.
- `WebAdress` was not renamed or touched.
- `frontend/src/pages/legacy-pages.tsx` was not changed.

## Known Risks

- Azure structured output currently requests JSON object mode but does not enforce arbitrary JSON schema guarantees.
- AWS Bedrock is a safe adapter shell only until the Bedrock Runtime SDK and model-specific payload mapping are added.
- JSON repair still uses the existing Google/Gemini repair path if a provider returns malformed JSON. This preserves current behavior but means Azure/AWS malformed JSON repair is not provider-local yet.
- `AI_PROVIDER_MODE=azure_first` can route eligible tasks to Azure only when Azure config is complete; otherwise it falls back to Google.

## Deferred Items

- Live Azure credential smoke test.
- Live AWS Bedrock implementation with SDK dependency and Converse-style request mapping.
- Strong schema enforcement for structured tasks.
- Optional system health center integration for safe provider booleans.
- Per-task admin controls beyond env-based routing.
