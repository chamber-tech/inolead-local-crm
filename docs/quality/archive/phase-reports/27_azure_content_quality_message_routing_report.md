# Phase 23B - Azure Content Quality and Message Routing Report

## Scope

- Routed selected explicit review/message tasks through the Phase 23A AI Provider Router.
- Kept Google/Gemini/Vertex as default with `AI_PROVIDER_MODE=google_only`.
- Limited Azure-first routing to Content Quality AI Review and review-first message generation tasks.
- Preserved Google routing for lead discovery, search-heavy workflows, B3, proposal, meeting prep, and other out-of-scope tasks.
- Added safe malformed-JSON handling for Azure structured responses so router fallback can occur before UI-facing parsing.

Out of scope: AWS Bedrock live implementation, frontend provider UI, migrations, Google integration changes, broad AI feature work, and any auto-send or auto-apply behavior.

## Source-Truth Preflight

Read before implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/26_ai_provider_router_foundation_report.md`
- `docs/ai-provider-router.md`
- `docs/quality/25g_content_quality_actions_and_message_improvement_report.md`
- `docs/quality/17b_content_quality_gate_foundation_report.md`
- `docs/quality/17_conversation_outreach_workspace_report.md`
- Attached Phase 23B request text.

## Files Inspected

- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/aiClient.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/services/ai/providers/googleProvider.ts`
- `backend/src/routes/contentQuality.routes.ts`
- `backend/src/services/contentQualityAiReview.service.ts`
- `backend/src/services/contentQuality.service.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `backend/src/schemas/contentQuality.schemas.ts`
- `backend/src/routes/communication.routes.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/routes/followups.routes.ts`
- `backend/src/services/suggestedResponse.service.ts`
- `backend/src/services/followUpDraft.service.ts`
- `frontend/src/components/quality/*`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/pages/AllLeadsPage.tsx`

## Files Changed

- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `docs/ai-provider-router.md`
- `docs/quality/27_azure_content_quality_message_routing_report.md`

## Current Phase 23A Router Status

- The backend provider router exists and remains backend-only.
- `GET /api/ai/providers/health` remains a safe diagnostics endpoint with no model call.
- Current safe diagnostics reported `AI_PROVIDER_MODE=google_only`.
- Google was available through the existing Vertex ADC mode.
- Azure was unavailable because Azure env names are not configured in this environment.
- AWS remains an adapter shell and was not touched for live routing in this phase.

## Task Routing Changes

Final policy:

- `content_quality_review`: Azure, Google fallback.
- `message_draft`: Azure, Google fallback.
- `improve_message`: Azure, Google fallback.
- `reply_analyzer`: Azure, Google fallback for future explicit analyzer usage.
- `lead_discovery`: Google.
- `next_best_action`: Google.
- `b3_synthesis`: Google.
- `proposal_draft`: Google.
- `proposal_review`: Google.
- `meeting_prep`: Google.
- `long_form_review`: Google.
- `generic_completion`: Google.

Router behavior changed so `azure_first` respects the task policy instead of prepending Azure to every task. This keeps B3/proposal/search-heavy tasks out of Azure for Phase 23B.

## Content Quality AI Review Routing

- `reviewContentQuality(...)` already routes through `generateJson(...)`.
- The task is explicitly `content_quality_review`.
- Deterministic `POST /api/content-quality/check` remains non-AI and unchanged.
- `POST /api/content-quality/ai-review` still requires `confirm: true` through the existing schema.
- AI Review still runs after deterministic validation and does not rewrite, approve, export, or send content.
- If Azure is configured and `AI_PROVIDER_MODE=azure_first`, this task attempts Azure first and falls back to Google if Azure is unavailable or returns a safe normalized provider error.

## Improve Message And Message Draft Routing

Explicit generation mapping:

- `improveMessage(...)`: `improve_message`.
- `generateFollowup(...)`: `message_draft`.
- `generateSuggestedResponse(...)`: changed from `reply_analyzer` to `message_draft`.
- `generatePostMeetingFollowUpDraft(...)`: `message_draft`.
- `generateSelectedOutreachAutomation(...)`: `message_draft`.

Review-first behavior remains unchanged:

- no AI on drawer open
- no AI on page load
- no AI on every keystroke
- no auto-replace
- no auto-send
- generated drafts remain editable
- save/apply remains explicit

## Provider Fallback Behavior

- `google_only`: all tasks route to Google/Gemini/Vertex.
- `azure_first`: only Azure-eligible review/message tasks route to Azure first.
- Azure missing config is treated as unavailable and falls back to Google for normal routed requests.
- Azure structured responses are checked for JSON-like output. Malformed structured output throws a safe provider error, allowing router fallback where policy allows it.
- Explicit provider smoke tests still report unavailable providers without failing the app build.

## Safe Diagnostics

Safe diagnostics command run:

```bash
npx tsx -e "import { describeAiProviders } from './backend/src/services/ai/providerRouter'; console.log(JSON.stringify(describeAiProviders(), null, 2));"
```

Result summary:

- mode: `google_only`
- Google: available
- Azure: unavailable with missing env names only
- AWS: unavailable adapter shell
- no secret values printed
- no model call performed

Safe `azure_first` policy diagnostics were also run outside the sandbox after `tsx` IPC permission failure in sandbox. It confirmed:

- `content_quality_review`: `["azure","google"]`
- `message_draft`: `["azure","google"]`
- `improve_message`: `["azure","google"]`
- `b3_synthesis`: `["google"]`
- `proposal_draft`: `["google"]`
- `proposal_review`: `["google"]`

## Smoke Testing

No live Azure smoke test was run.

Reason:

- Azure diagnostics reported missing Azure env names.
- The user did not explicitly approve a live Azure call.
- This phase must not run paid AI calls automatically.

Safe unavailable smoke test run:

```bash
npm run ai:smoke -- --provider azure --task content_quality_review
```

Result:

- passed outside sandbox after `tsx` IPC permission issue in sandbox
- returned only safe unavailable env-name reasons
- no live model call was made
- no secrets printed

## UI / Browser Verification

No browser/UI verification was run for this phase because no frontend behavior or provider-specific frontend logic was changed.

Phase 22G already verified:

- AI Review confirmation appears.
- Cancel makes zero AI calls.
- Confirm triggers AI Review.
- deterministic Quality Check remains separate.
- Improve Message generation is explicit.
- drafts remain editable and save remains explicit.

This phase preserved those frontend paths and only changed backend task routing.

## Command Results

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.

## Compatibility And Safety

- No frontend provider logic was added.
- No frontend UI was redesigned.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No migrations were added.
- SQLite data was not reset, deleted, migrated, inspected, or copied.
- `WebAdress` was not renamed or touched.
- `.env.local` contents were not inspected, printed, copied, summarized, or exposed.
- No secrets, endpoints, keys, tokens, account IDs, or local paths were exposed to the frontend.
- No Google integration behavior was changed.
- No AI runs on startup, page load, drawer open, or keystroke.
- No auto-send or auto-apply behavior was added.
- LinkedIn and WhatsApp remain copy-only.
- Gmail send remains explicit confirmation-only.
- Deterministic Content Quality remains non-AI.
- Generated/improved content remains reviewable and editable.

## Known Risks

- Azure structured output is requested through JSON-object response format, but arbitrary schema guarantees remain deferred.
- JSON repair still uses the existing Google repair path after router output. Azure malformed JSON is now detected earlier for structured responses so fallback can occur before repair where policy allows.
- Live Azure behavior was not validated because Azure config was unavailable and no explicit live-call approval was given.

## Deferred Items

- Live Azure smoke tests for `content_quality_review` and `message_draft` after explicit approval and configured credentials.
- Per-task observability of selected provider in internal logs without exposing secrets.
- Strong schema enforcement for structured Azure tasks.
- AWS Bedrock live implementation.
