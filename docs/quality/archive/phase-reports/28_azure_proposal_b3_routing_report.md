# Phase 23C - Azure Proposal and B3 Routing Report

## Scope

- Routed `b3_synthesis` Azure-first with Google fallback when `AI_PROVIDER_MODE=azure_first`.
- Routed `proposal_draft` Azure-first with Google fallback when `AI_PROVIDER_MODE=azure_first`.
- Kept `google_only` behavior as Google-only.
- Kept lead discovery, search-heavy workflows, proposal review, AWS live work, Google integrations, frontend provider UI, migrations, and SQLite data out of scope.
- Preserved review-first B3 and proposal workflows: generation remains explicit, drafts remain reviewable/editable, and apply/export/send remain explicit.

## Source-Truth Preflight

Read before and during implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/ai-provider-router.md`
- `docs/quality/26_ai_provider_router_foundation_report.md`
- `docs/quality/27_azure_content_quality_message_routing_report.md`
- `docs/quality/27b_live_azure_provider_smoke_report.md`
- `docs/quality/25f_companies_company_profile_b3_contact_discovery_report.md`
- `docs/quality/19_proposal_presentation_export_studio_report.md`
- Attached Phase 23C request text.

`.env.local` secret values were not inspected, printed, copied, summarized, or exposed.

## Files Inspected

- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/providers/azureOpenAIProvider.ts`
- `backend/src/services/ai/providers/googleProvider.ts`
- `backend/src/scripts/aiProviderSmoke.ts`
- `backend/src/routes/companies.routes.ts`
- `backend/src/db/repositories/b3Profiles.repo.ts`
- `backend/src/routes/salesArtifacts.routes.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/schemas/salesArtifact.schemas.ts`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/pages/ProposalStudioPage.tsx`
- `frontend/src/api/proposals.api.ts`

## Files Changed

- `backend/src/services/ai/tasks.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/aiClient.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/routes/salesArtifacts.routes.ts`
- `docs/ai-provider-router.md`
- `docs/quality/28_azure_proposal_b3_routing_report.md`

## Current Azure Smoke Status From Phase 23B-L

Phase 23B-L confirmed live Azure smoke success for:

- `content_quality_review`
- `message_draft`

It also added backend-only support for Azure OpenAI `/openai/v1/responses` endpoints and preserved the older chat completions path.

## Task Routing Policy Before And After

Before Phase 23C:

- `b3_synthesis`: Google.
- `proposal_draft`: Google.
- `content_quality_review`, `message_draft`, `improve_message`, `reply_analyzer`: Azure, Google fallback.
- `lead_discovery`: Google.
- `proposal_review`: Google.

After Phase 23C:

- `b3_synthesis`: Azure, Google fallback.
- `proposal_draft`: Azure, Google fallback.
- `content_quality_review`, `message_draft`, `improve_message`, `reply_analyzer`: Azure, Google fallback.
- `lead_discovery`: Google.
- `proposal_review`: Google.

Safe `azure_first` policy diagnostics confirmed:

- `content_quality_review`: `azure`, `google`.
- `message_draft`: `azure`, `google`.
- `improve_message`: `azure`, `google`.
- `b3_synthesis`: `azure`, `google`.
- `proposal_draft`: `azure`, `google`.
- `lead_discovery`: `google`.
- `proposal_review`: `google`.

## B3 Generation Routing Behavior

- Company B3 generation already called `generateB3Automation(...)`.
- `generateB3Automation(...)` already uses task `b3_synthesis`.
- Phase 23C changed only the task policy so `b3_synthesis` becomes Azure-first when provider mode allows it.
- `POST /companies/:id/generate-b3` still supports `preview: true` and returns a draft without writing.
- `POST /companies/:id/apply-b3` remains the explicit apply path.
- Existing B3 replacement still requires explicit `replaceExisting`.
- No B3 generation was added to page load, modal open, or keystrokes.

## Proposal Draft Routing Behavior

- `POST /sales-artifacts/:id/generate-draft` remains the explicit proposal draft action.
- Proposal-type artifact draft generation now calls `generateProposalDraftAutomation(...)`.
- `generateProposalDraftAutomation(...)` routes through task `proposal_draft`.
- The generated draft is normalized into safe Markdown sections before storage so object-like provider output cannot render as `[object Object]`.
- Proposal drafts remain editable in the existing Proposal Studio edit drawer.
- Review, export, external link attach, and manual mark sent/shared remain separate explicit actions.
- Presentation/deck content generation was not expanded in this phase.

## Fallback Behavior

- `google_only`: B3 and proposal draft route to Google only.
- `azure_first`: B3 and proposal draft try Azure first, then Google if Azure is unavailable or returns a safe normalized provider error.
- If all routed providers fail, the backend returns a safe error from the existing route error handling path.
- No production request calls multiple paid providers unless the first routed provider is unavailable or fails and policy allows fallback.

## Live Azure Smoke Results

Explicit smoke commands were run with no CRM data:

- `npm run ai:smoke -- --provider azure --task b3_synthesis` - passed.
- `npm run ai:smoke -- --provider azure --task proposal_draft` - passed.

Both returned provider `azure`, model label `azure:structured`, and a short sanitized JSON preview. No secrets, endpoints, deployment names, tokens, or raw provider responses were printed.

## UI And Browser Verification

No browser/UI verification was run for this phase because no frontend UX, controls, provider labels, or provider-specific frontend behavior changed.

Behavior was preserved by code inspection and build verification:

- B3 modal still opens only from explicit Generate B3 actions.
- B3 preview still does not apply until explicit Apply.
- Existing B3 replacement confirmation remains in the frontend workflow.
- Proposal draft generation remains behind explicit Generate draft action.
- Proposal content remains reviewable/editable before export.
- Export, Google Docs/Slides attempts, external link attach, and mark sent/shared remain explicit.

Live UI generation was not used because it would call paid AI and mutate local runtime artifact/B3 data; live provider validation was done through explicit smoke tests.

## No-Secret Handling

- `.env.local` values were not inspected or printed.
- Smoke commands used existing local environment loading and printed only sanitized smoke output.
- No provider credentials, endpoints, deployment names, tokens, or raw provider responses were written to docs or frontend code.
- A final source/report scan found no copied Azure key or endpoint outside `.env.local`.

## Command Results

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.
- `AI_PROVIDER_MODE=azure_first` policy diagnostic - passed after rerun outside sandbox because `tsx` IPC pipe creation was blocked by the macOS sandbox.
- `npm run ai:smoke -- --provider azure --task b3_synthesis` - passed.
- `npm run ai:smoke -- --provider azure --task proposal_draft` - passed.

## Compatibility And Safety

- No frontend provider picker or frontend provider labels were added.
- No provider config was exposed to frontend code.
- No migrations were added.
- SQLite data was not reset, deleted, destructively migrated, inspected, or copied.
- `WebAdress` was not renamed or touched.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No AWS live implementation was added.
- No Google integrations were mutated.
- Google Docs/Slides/Drive creation remains unavailable and explicit.
- No AI runs on startup, page load, modal open, or keystroke.
- No auto-apply, auto-export, or auto-send behavior was added.
- LinkedIn and WhatsApp remain copy-only.

## Known Risks

- Azure structured output still relies on JSON-object style prompting/response options; arbitrary schema enforcement remains deferred.
- Proposal draft generation now depends on live provider availability for proposal-type artifacts. Router fallback covers Azure-to-Google in `azure_first`, but if all providers fail, draft generation fails with a safe error instead of silently using deterministic local content.
- The Azure key was previously visible in the user-provided IDE selection text during Phase 23B-L and should be rotated/regenerated after testing.

## Deferred Items

- AWS Bedrock Runtime SDK wiring and live smoke.
- Proposal review / long-form review routing.
- Presentation/deck AI generation beyond the existing deterministic draft path.
- Strong structured schema enforcement.
- Frontend provider diagnostics UI, if ever needed, behind backend-safe redaction.
