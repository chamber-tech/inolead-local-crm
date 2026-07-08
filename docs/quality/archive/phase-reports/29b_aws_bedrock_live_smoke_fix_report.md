# Phase 23D-L - AWS Bedrock Live Smoke Compatibility Report

## Scope

- Investigated the AWS Bedrock `Operation not allowed` failure from Phase 23D.
- Added backend-only Bedrock control-plane diagnostics support through the AWS SDK.
- Added safer AWS runtime model resolution for inference-profile-only models.
- Re-ran explicit live AWS smoke tests for `proposal_review`, `long_form_review`, and `b3_critique`.

Out of scope: frontend UI/provider logic, Azure routing changes, Google routing changes, migrations, SQLite data, Google integrations, and `frontend/src/pages/legacy-pages.tsx`.

## Source-Truth Preflight

Read before and during implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/ai-provider-router.md`
- `docs/quality/29_aws_bedrock_reviewer_fallback_report.md`
- `docs/quality/28_azure_proposal_b3_routing_report.md`
- Attached Phase 23D-L request text.

`.env.local` secret values were not inspected, printed, copied, summarized, or exposed. Diagnostics printed only safe presence, family, count, policy, and sanitized error categories.

## Files Inspected

- `backend/src/services/ai/providers/awsBedrockProvider.ts`
- `backend/src/services/ai/providerRouter.ts`
- `backend/src/services/ai/providerTypes.ts`
- `backend/src/services/ai/tasks.ts`
- `backend/src/scripts/aiProviderSmoke.ts`
- `backend/src/config.ts`
- `backend/package.json`
- `docs/quality/29_aws_bedrock_reviewer_fallback_report.md`

## Files Changed

- `backend/src/services/ai/providers/awsBedrockProvider.ts`
- `backend/package.json`
- `package-lock.json`
- `docs/quality/29b_aws_bedrock_live_smoke_fix_report.md`

## Root Cause Status

The root cause was narrowed but not fully resolved:

- AWS CLI identity check succeeded without printing account identity.
- Bedrock model metadata lookup succeeded.
- The configured AWS Bedrock models are present and metadata-readable.
- The configured model families are AWS reviewer/strong and fast families, but they report `INFERENCE_PROFILE` support only.
- Exact configured model values did not match a system inference profile in the selected account/region.
- System inference profiles exist for the relevant families, but live runtime invocation still returns sanitized `Operation not allowed`.

This points to a remaining Bedrock account/region/model-access or runtime compatibility issue, not a missing local environment variable. AWS live readiness was not claimed.

## Fix Applied

- Added `@aws-sdk/client-bedrock` for safe backend-only Bedrock metadata/profile lookup.
- Kept `@aws-sdk/client-bedrock-runtime` as the runtime invocation dependency.
- Added inference profile resolution for models that support only `INFERENCE_PROFILE`.
- Added limited same-family inference profile fallback candidates.
- Added ID and ARN profile candidate support without logging either value.
- Added `InvokeModelCommand` fallback for known native model families when Converse compatibility fails.
- Added native request/response shaping for Anthropic, Amazon Nova, Meta, Mistral, Cohere, and Titan-style fallback bodies.
- Improved AWS error normalization to avoid double-wrapped provider errors and keep messages sanitized.

## Safe Diagnostics

Safe diagnostics confirmed:

- AWS region: present.
- AWS profile: present.
- AWS Bedrock fast/strong/reviewer env names: present.
- Unique configured AWS model count: 2.
- Reviewer and strong configured model values are equivalent.
- Bedrock listed system inference profiles by family without printing profile IDs.
- AWS provider availability through backend diagnostics: available.
- AWS provider missing config: none.

No account id, endpoint, credential file path, AWS access key, secret key, session token, full model id, inference profile id, or raw provider response was printed or written.

## Live AWS Smoke Results

Explicit smoke commands used no CRM data.

- `npm run ai:smoke -- --provider aws --task proposal_review` - failed safely with `AWS Bedrock provider validation error. Operation not allowed`.
- `npm run ai:smoke -- --provider aws --task long_form_review` - failed safely with `AWS Bedrock provider validation error. Operation not allowed`.
- `npm run ai:smoke -- --provider aws --task b3_critique` - failed safely with `AWS Bedrock provider validation error. Operation not allowed`.

All three reached provider `aws`, but none produced a successful live AWS output. AWS reviewer readiness remains blocked.

## Task Policy Confirmation

Safe backend diagnostics confirmed current policy keeps the intended scope:

- `proposal_review`: AWS, Azure, Google.
- `long_form_review`: AWS, Google.
- `b3_critique`: AWS, Azure, Google.
- `b3_synthesis`: Azure, Google.
- `proposal_draft`: Azure, Google.
- `lead_discovery`: Google.
- `message_draft`: Azure, Google.
- `content_quality_review`: Azure, Google.

No new product workflow was routed to AWS.

## Command Results

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.
- Safe AWS CLI identity/model metadata diagnostics - identity and metadata checks succeeded, with no account/model ids printed.
- Safe AWS profile family/count diagnostics - completed without printing model/profile ids.
- Live AWS smoke for `proposal_review` - failed safely with sanitized `Operation not allowed`.
- Live AWS smoke for `long_form_review` - failed safely with sanitized `Operation not allowed`.
- Live AWS smoke for `b3_critique` - failed safely with sanitized `Operation not allowed`.
- Secret-pattern scan for AWS credential-shaped values outside `.env.local` - no matches.

## Compatibility And Safety

- No frontend code was changed for provider behavior.
- No provider credentials, model ids, endpoint values, account ids, or profile ids were exposed to frontend code.
- No migrations were added.
- SQLite data was not reset, deleted, inspected, or destructively migrated.
- `WebAdress` was not renamed or touched.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No Google integration code was changed.
- No AI runs on startup, page load, modal open, or keystroke.
- No auto-send or auto-apply behavior was added.
- Live AWS calls were explicit smoke commands only.

## Known Risks

- AWS reviewer tasks remain unavailable in live smoke until the Bedrock account/region/model access issue is corrected.
- Same-family profile fallback is intentionally limited, but failed candidates can make AWS validation attempts slower before returning the safe error.
- The current local provider mode is loaded from backend local environment; command-line overrides can be superseded by the existing config loader's `.env.local` override behavior.

## Deferred Items

- AWS console-side model access correction for the selected region/account/profile.
- Re-running the three AWS smoke tests after Bedrock access is fixed.
- Tightening AWS runtime candidate selection once the exact working inference profile pattern is known.
- Any frontend diagnostics UI, if ever needed, behind backend-safe redaction only.
