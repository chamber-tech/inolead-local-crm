# Phase 23B-L - Live Azure Provider Smoke and Diagnostics Report

## Scope

- Ran backend-only provider diagnostics for the Phase 23B Azure routing path.
- Ran explicit Azure smoke commands for `content_quality_review` and `message_draft`.
- Verified Azure unavailable behavior remains safe when required backend environment names are not loaded.
- Verified live Azure smoke success for `content_quality_review` and `message_draft` after local Azure env values were present.
- Added backend-only support for Azure OpenAI Responses API endpoints while preserving the existing chat completions path.
- Tightened provider error sanitization so provider/network failures do not echo endpoints, URLs, or secret-shaped values.

Out of scope: frontend UI, AWS live adapter work, B3/proposal routing, migrations, SQLite data, Google integrations, and `legacy-pages.tsx`.

## Source-Truth Preflight

Read before and during implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/26_ai_provider_router_foundation_report.md`
- `docs/quality/27_azure_content_quality_message_routing_report.md`
- `docs/ai-provider-router.md`
- Attached Phase 23B-L request text.

`.env.local` secret values were not inspected, printed, copied, summarized, or exposed. Presence checks printed only `present` or `missing`.

## Files Inspected

- `backend/src/config.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/scripts/aiProviderSmoke.ts`

## Files Changed

- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/scripts/aiProviderSmoke.ts`
- `docs/quality/27b_live_azure_provider_smoke_report.md`

## Diagnostics Summary

Initial safe backend diagnostics through `describeAiProviders()` reported:

- Provider mode: `google_only`.
- Google: available.
- Azure: unavailable because required Azure environment names were not loaded by backend config:
  - `AZURE_OPENAI_ENDPOINT missing`
  - `AZURE_OPENAI_API_KEY missing`
  - `AZURE_OPENAI_API_VERSION missing`
  - `AZURE_OPENAI_DEPLOYMENT_* missing`
- AWS: unavailable shell, as expected for this phase.
- Default `google_only` task policy routes all tasks to Google.

No paid model call was made by diagnostics, and no provider secret or endpoint value was printed.

After local Azure environment values were present, the required Azure names all passed a safe presence-only check.

## Azure-First Policy Check

With `AI_PROVIDER_MODE=azure_first`, safe task policy diagnostics confirmed:

- `content_quality_review`: `azure`, then `google`.
- `message_draft`: `azure`, then `google`.
- `improve_message`: `azure`, then `google`.
- `reply_analyzer`: `azure`, then `google`.
- `lead_discovery`: `google`.
- `b3_synthesis`: `google`.
- `proposal_draft`: `google`.
- `proposal_review`: `google`.

This preserves the Phase 23B-L boundary: Azure is eligible only for the intended review/message paths, while lead discovery, B3, and proposal workflows remain on Google policy.

## Azure Smoke Results

Commands run explicitly:

- `npm run ai:smoke -- --provider azure --task content_quality_review`
- `npm run ai:smoke -- --provider azure --task message_draft`

Initial commands exited before any live Azure model call because Azure provider availability failed safely with missing backend config names:

- `AZURE_OPENAI_ENDPOINT missing`
- `AZURE_OPENAI_API_KEY missing`
- `AZURE_OPENAI_API_VERSION missing`
- `AZURE_OPENAI_DEPLOYMENT_* missing`

This confirmed the smoke path does not attempt a paid provider call when required configuration is unavailable.

After the local Azure env values were present, both live smoke tests reached Azure. They initially returned sanitized `Resource not found` errors because the configured endpoint used an Azure OpenAI Responses API path, while the adapter only built chat completions URLs. The adapter now detects `/openai/v1/responses` endpoints and sends Responses API-compatible payloads.

Final live smoke results:

- `content_quality_review` - passed with provider `azure`, model label `azure:structured`, and sanitized preview output.
- `message_draft` - passed with provider `azure`, model label `azure:structured`, and sanitized preview output.

## Error Sanitization Fix

- Azure adapter network/fetch failures are wrapped with a generic backend-safe message.
- Azure HTTP error details are sanitized before being thrown.
- Provider router fallback errors sanitize URLs and secret-shaped strings.
- Smoke script errors sanitize URLs and secret-shaped strings before printing.
- Azure adapter supports both resource-root chat completions endpoints and explicit `/openai/v1/responses` endpoints.

This keeps provider diagnostics useful without leaking endpoint values, API keys, bearer tokens, or raw provider URLs.

## Command Results

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.
- Backend-only provider diagnostics - passed with safe unavailable Azure status.
- `AI_PROVIDER_MODE=azure_first` policy diagnostic - passed after rerun outside sandbox because `tsx` IPC pipe creation was blocked by the macOS sandbox.
- Azure smoke for `content_quality_review` - initially safe unavailable, then passed after local env presence and Responses endpoint support.
- Azure smoke for `message_draft` - initially safe unavailable, then passed after local env presence and Responses endpoint support.

## Compatibility And Safety

- No frontend code was changed for provider logic or provider diagnostics.
- No provider credentials, deployment names, endpoint values, or model names were exposed to frontend code.
- `.env.local` was not read or summarized.
- No migrations were added.
- SQLite data was not reset, deleted, or destructively migrated.
- `WebAdress` was not renamed or touched.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No AWS live call path was added.
- No AI runs on app startup, page load, modal open, or keystroke.
- No auto-send behavior was added.
- Live Azure smoke tests were explicit command-line checks only.

## Known Risks

- The Azure key was visible in the user-provided IDE selection text during the session. It should be rotated/regenerated in Azure after testing.
- The Responses API path was verified by smoke tests, but deeper structured schema guarantees remain deferred from Phase 23A.

## Deferred Items

- AWS Bedrock Runtime SDK wiring and live smoke.
- B3/proposal provider routing.
- Frontend diagnostics UI, if ever needed, behind backend-safe redaction.
