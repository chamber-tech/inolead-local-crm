# Phase 23D - AWS Bedrock Reviewer and Fallback Foundation Report

## Scope

- Implemented a backend-only live AWS Bedrock Runtime provider behind the existing AI Provider Router.
- Focused AWS routing on explicit reviewer/critique tasks only.
- Added backend-only `b3_critique` task support for smoke/dev validation; no frontend UI was added.
- Kept Google/Gemini/Vertex and Azure OpenAI behavior intact.
- Kept lead discovery, normal message generation, B3 synthesis, and proposal draft away from AWS.

Out of scope: frontend provider UI, AWS account/credential management, migrations, SQLite changes, Google integration changes, Google Docs/Slides/Drive mutations, and `legacy-pages.tsx`.

## Source-Truth Preflight

Read before and during implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/ai-provider-router.md`
- `docs/quality/26_ai_provider_router_foundation_report.md`
- `docs/quality/27_azure_content_quality_message_routing_report.md`
- `docs/quality/27b_live_azure_provider_smoke_report.md`
- `docs/quality/28_azure_proposal_b3_routing_report.md`
- `docs/quality/25f_companies_company_profile_b3_contact_discovery_report.md`
- `docs/quality/19_proposal_presentation_export_studio_report.md`
- Attached Phase 23D request text.

`.env.local` secret values were not inspected, printed, copied, summarized, or exposed.

## Files Inspected

- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/aiClient.ts`
- `backend/src/services/ai/providers/awsBedrockProvider.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/services/ai/providers/googleProvider.ts`
- `backend/src/scripts/aiProviderSmoke.ts`
- `backend/src/config.ts`
- `backend/package.json`
- `package.json`
- `.env.example`
- `backend/src/routes/salesArtifacts.routes.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/routes/companies.routes.ts`
- `backend/src/db/repositories/b3Profiles.repo.ts`
- `frontend/src/pages/ProposalStudioPage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `docs/ai-provider-router.md`
- `docs/quality/28_azure_proposal_b3_routing_report.md`

## Files Changed

- `.env.example`
- `backend/package.json`
- `package-lock.json`
- `backend/src/services/ai/providers/awsBedrockProvider.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/providerRouter.ts`
- `docs/ai-provider-router.md`
- `docs/quality/29_aws_bedrock_reviewer_fallback_report.md`

## AWS Provider Implementation Summary

Before Phase 23D:

- AWS provider was an adapter shell.
- It always reported unavailable because the Bedrock Runtime SDK was not installed.
- It did not support live generation.

After Phase 23D:

- AWS provider uses Bedrock Runtime `ConverseCommand`.
- It uses the standard AWS SDK credential chain.
- It uses backend env/config for `AWS_REGION`, `AWS_PROFILE`, and model env names.
- `describeAvailability()` performs no paid model call and reports only safe booleans, missing env-name reasons, and safe model labels.
- `generateText(...)` returns normalized text, provider `aws`, safe model label such as `aws:reviewer`, optional usage, and warnings.
- `generateStructured(...)` is supported by prompt-level JSON instruction and returns through the same normalized path.
- AWS errors are normalized and sanitized for account ids, credential-shaped strings, endpoint URLs, and local user paths.

## Dependency Changes

Added the smallest live Bedrock Runtime SDK dependency needed for this phase:

- `@aws-sdk/client-bedrock-runtime`

No AWS SDK dependency was exposed to frontend code.

## Environment Variables

AWS env names used by backend config:

- `AWS_REGION`
- `AWS_PROFILE`
- `AWS_BEDROCK_MODEL_FAST`
- `AWS_BEDROCK_MODEL_STRONG`
- `AWS_BEDROCK_MODEL_REVIEWER`

No real values were written to docs, logs, source, or frontend code.

## AWS Diagnostics Result

Safe backend diagnostics after local env loading reported:

- AWS provider available: `true`.
- Missing: none.
- Safe model labels: `aws:fast`, `aws:strong`, `aws:reviewer`.
- Supports: text and structured output, no search.

The diagnostics endpoint/path did not call Bedrock and did not print credentials, account id, credential file paths, endpoints, or raw provider metadata.

## Task Policy Before And After

Before Phase 23D:

- `proposal_review`: Google.
- `long_form_review`: Google.
- `b3_critique`: not present.

After Phase 23D:

- `proposal_review`: AWS, Azure, Google fallback.
- `long_form_review`: AWS, Google fallback.
- `b3_critique`: AWS, Azure, Google fallback.

Unchanged:

- `lead_discovery`: Google.
- `content_quality_review`: Azure, Google fallback.
- `message_draft`: Azure, Google fallback.
- `improve_message`: Azure, Google fallback.
- `reply_analyzer`: Azure, Google fallback.
- `b3_synthesis`: Azure, Google fallback.
- `proposal_draft`: Azure, Google fallback.

Policy diagnostics confirmed these routes with safe provider labels only.

## Review And Critique Behavior

- No proposal review UI was added.
- No B3 critique UI was added.
- No proposal or B3 content is rewritten, applied, exported, sent, or shared automatically.
- AWS review/critique currently runs only through explicit smoke/dev commands or future explicit backend actions.
- If a future UI action is added, it must remain review-only and explicit.

## Fallback Behavior

- `google_only`: all production tasks remain Google-only.
- Non-`google_only` modes use task policy order.
- AWS is only first for review/critique tasks.
- No production request calls multiple paid providers unless the first provider fails or is unavailable and the task policy allows fallback.
- Explicit provider smoke commands call only the selected provider.

## Smoke Test Results

Explicit AWS smoke commands were run with no CRM data:

- `npm run ai:smoke -- --provider aws --task proposal_review`
- `npm run ai:smoke -- --provider aws --task long_form_review`
- `npm run ai:smoke -- --provider aws --task b3_critique`

All three reached the live AWS provider path but returned the same safe failure category:

- AWS Bedrock provider validation error.
- Sanitized message: `Operation not allowed`.

No app startup/build failure occurred. No AWS access key, secret key, session token, account id, credential path, endpoint, raw provider response, or model id was printed.

## UI And Browser Verification

No browser/UI verification was run because this phase made no frontend changes.

Existing review-first behavior remains unchanged:

- No AI on page load or keystroke.
- No auto-apply.
- No auto-export.
- No auto-send.
- Proposal and B3 review/critique frontend integration is deferred.

## No-Secret Handling

- `.env.local` values were not inspected or printed.
- Smoke commands used backend/local env loading and printed sanitized output only.
- AWS credentials, account id, credential file paths, endpoints, and raw provider responses were not logged or documented.
- Provider health remains backend-only and performs no paid model call.

## Command Results

- `npm install @aws-sdk/client-bedrock-runtime --workspace backend` - first sandbox attempt failed on registry DNS; approved outside-sandbox retry passed.
- AWS diagnostics - passed with safe availability output.
- `npm run ai:smoke -- --provider aws --task proposal_review` - safe provider validation error, no secret output.
- `npm run ai:smoke -- --provider aws --task long_form_review` - safe provider validation error, no secret output.
- `npm run ai:smoke -- --provider aws --task b3_critique` - safe provider validation error, no secret output.
- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.

## Compatibility And Safety

- No frontend provider logic was added.
- No provider config was exposed to frontend code.
- No migrations were added.
- SQLite data was not reset, deleted, destructively migrated, inspected, or copied.
- `WebAdress` was not renamed or touched.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No Google integrations were changed.
- No Azure routing was replaced.
- No lead discovery routing was changed.
- No B3 synthesis or proposal draft routing was moved away from Azure/Google.
- No AI runs on startup, page load, modal open, or keystroke.
- No auto-send, auto-export, or auto-apply behavior was added.
- LinkedIn and WhatsApp remain copy-only.

## Known Risks

- Live AWS credentials/config were present enough for availability diagnostics, but Bedrock returned `Operation not allowed` for the tested Converse calls. This is documented as a provider validation/model-operation issue, likely requiring model access, model id, region, or operation compatibility review in AWS.
- Structured AWS output is prompt-directed in this phase; stronger schema guarantees remain deferred.
- `b3_critique` exists as a backend/smoke task only and has no product UI entry.

## Deferred Items

- Resolve AWS Bedrock `Operation not allowed` by checking model access, region, model id, and Converse support in AWS.
- Add explicit proposal review UI only if it remains review-only and non-mutating.
- Add explicit B3 critique UI only if it does not overwrite or apply changes automatically.
- Strong structured schema enforcement for AWS responses.
- AWS fallback generation remains deferred.
