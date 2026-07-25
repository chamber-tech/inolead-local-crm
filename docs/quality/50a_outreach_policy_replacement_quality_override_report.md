# Phase 50A — Outreach Policy Replacement and Quality Override Fix

Date: 2026-07-16
Status: Complete

## Scope

Phase 50A replaced the mandatory LinkedIn free-offer policy with a relationship-aware outreach policy, added `STRATEGIC_ADVISOR` support, separated hard safety failures from reviewable policy/style warnings, and added an explicit warning-override workflow. The work preserves review-first behavior, LinkedIn/WhatsApp copy-only delivery, Gmail confirmation, and local-first data safety.

No migration, destructive database operation, automatic AI call, automatic send, or Google mutation was added.

## Instructions and reports inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- Phase 41E, Phase 47A, Phase 48, Phase 49, and current master-context quality reports
- Current outreach generation, content-quality, communication-timeline, Conversation, Lead Automation, and Proposal Studio sources

## Previous policy issue

The previous active LinkedIn rule treated the exact phrase `As a free first step...` as mandatory and expected it exactly once. This incorrectly blocked otherwise usable investor, partner, advisor, guidance, introduction, feedback, and relationship-building outreach. Stored checks created under the obsolete rule could also keep presenting the old reason after the policy changed.

## Implemented policy

The shared relationship model now supports exactly:

- `CUSTOMER`
- `SALES_PARTNER`
- `INVESTOR`
- `STRATEGIC_ADVISOR`

The generator classifies the intended relationship before writing and uses P3/context silently. It no longer asks the model to restate a lead or company profile. A free offer is optional, not mandatory. If used, the exact `As a free first step...` form is allowed once; it is not forced for investor/advisor guidance, introductions, feedback, market-entry support, or relationship building.

The four directions are distinct:

- Customer: relevant operational value and an appropriate next step
- Sales partner: joint opportunity and collaboration
- Investor: concise thesis/fit and a relationship-building next step
- Strategic advisor: guidance, feedback, introductions, or market-entry support

The active source was searched for the obsolete mandatory wording and v1 policy identifier; no conflicting active implementation remains.

## Content Quality behavior

The quality gate now distinguishes:

### Hard safety blocks

- empty/corrupt content
- raw JSON or `[object Object]`
- secret, token, environment, or unsafe local-path exposure
- corrupted placeholders
- auto-send language or unsafe delivery mode
- unsupported contact information
- other deterministic technical safety failures

Hard blocks cannot be overridden.

### Reviewable issues and warnings

- outreach policy/style findings
- relationship-direction mixing
- unsupported commercial/prior-relationship/meeting claims in outreach
- optional free-offer wording problems
- sentences beginning with `If`
- length and readability guidance
- AI-review concerns when no deterministic hard-safety block exists

These items require review but do not masquerade as technical safety failures.

Old pre-v3 outreach checks remain preserved in SQLite history, but are excluded from current/active issue display. Rechecking is explicit; no audit or AI work runs on page load.

## Explicit quality override

Conversation and Lead Automation now provide a review-first override for warning-only outreach. The user must open the confirmation dialog and check the exact acknowledgement:

`I reviewed these warnings and want to use this outreach.`

The backend independently validates that acknowledgement. Successful overrides record the quality check, approval/override timestamps, the user decision, the original quality status, and the issues present at override time. Editing or regenerating content clears stale quality/override state. Hard safety blocks remain non-overridable.

## Channel safety

- LinkedIn remains manual copy-only.
- Copy is unavailable until content passes review or receives the explicit warning override.
- Gmail still requires reviewed content plus its separate final send confirmation.
- No send action was triggered during verification.
- No AI call occurs on load or keystroke.

## Files changed

### Backend

- `backend/src/services/ai/linkedinOutreachPolicy.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `backend/src/services/contentQualityAiReview.service.ts`
- `backend/src/services/contentQuality.service.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/db/repositories/contentQualityChecks.repo.ts`
- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/schemas/communication.schemas.ts`

### Frontend

- `frontend/src/api/conversations.api.ts`
- `frontend/src/components/automation/OutreachDraftPanel.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/components/quality/ContentQualityBadge.tsx`
- `frontend/src/components/quality/ContentQualityPanel.tsx`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/pages/ProposalStudioPage.tsx`
- `frontend/src/types/automation.ts`
- `frontend/src/types/proposal.ts`

### Documentation

- `docs/quality/50a_outreach_policy_replacement_quality_override_report.md`

## Focused verification

A deterministic four-case fixture verified classification and inspection for customer, sales partner, investor, and strategic advisor messages. The customer example could use one suitable free step; partner, investor, and advisor examples were valid with zero free-offer phrases. Raw JSON remained blocked. A sentence beginning with `If` produced a review warning rather than a hard safety block.

The classifier was also checked for underscore/hyphen normalization and for avoiding false advisor classification from a generic job title.

## Manual browser verification

Verified against the running local application:

- An existing LinkedIn draft with an obsolete v2 check loaded as Not Checked; the old mandatory-free-offer reason was absent.
- Explicit `Run Quality Check` returned `Needs review`, score 93, with an optional-free-offer wording warning rather than a hard block.
- `Approve anyway` opened the acknowledgement dialog; confirmation remained disabled until the checkbox was selected.
- After confirmation, the draft became reviewed and manual copy became available.
- Backend read-back confirmed the override metadata and confirmed zero active findings using the obsolete mandatory reason.
- An existing Gmail draft was reviewed, then the Gmail confirmation dialog was inspected. It showed reviewed/ready status, required its own checkbox, and kept `Confirm & send email` disabled.
- Proposal Studio displayed Customer, Sales partner, Investor, and Strategic advisor as human-readable options.
- No raw JSON, `[object Object]`, or browser-console error was observed in the checked paths.
- Frontend and backend health endpoints returned HTTP 200 on ports 5173 and 4100.

To avoid unnecessary provider use and persistent test records, four live AI generations were not triggered in the browser. The four relationship variants were instead exercised through the shared deterministic classifier/inspector fixture, while the browser covered the real stored-draft quality, override, copy, Gmail-confirmation, and Proposal-selector flows.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS — backend TypeScript and frontend production build; 1700 modules transformed |

## Data and safety notes

Browser QA created a deterministic v3 quality check for an existing LinkedIn draft and recorded the explicitly confirmed warning override. An existing email draft was marked reviewed for the Gmail confirmation-path check. No message was externally sent. No migration, database reset, secret inspection, or destructive operation occurred.

## Known risks

- Live provider wording can vary; the shared policy and deterministic inspector are verified, but this phase intentionally avoided provider-backed generation during QA.
- Historical pre-v3 checks remain in audit history by design. Users must explicitly rerun quality checks to create current results.
- Lead Automation stores quality/override evidence in its resumable draft snapshot; after a CRM communication event is created, Conversation provides the full event-level audit trail.
- The repository does not currently provide a comprehensive automated end-to-end test suite for all outreach UI paths.

## Deferred work

- Optional, user-selected rechecking of historical outreach content; never automatic or bulk by default
- Provider-backed smoke fixtures when explicit provider usage is desired
- Broader Proposal Studio redesign, which is outside Phase 50A

## Completion decision

Phase 50A acceptance criteria are satisfied. The obsolete mandatory free-offer rule is no longer active, strategic-advisor outreach is supported, warning-only content has an explicit auditable override, hard safety blocks remain enforced, channel confirmation rules remain intact, and all required commands pass.
