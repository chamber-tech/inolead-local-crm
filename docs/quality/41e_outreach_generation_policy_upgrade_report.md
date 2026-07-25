# Phase 41E — Outreach Generation Policy Upgrade

Date: 2026-07-15
Status: Complete with deterministic policy, API, build, and browser-path verification

## Scope

This phase upgrades explicit LinkedIn outreach generation to one relationship-aware InoFamily policy shared by Lead Automation, Conversation outreach creation, Conversation what-to-send generation, and LinkedIn improve/rewrite. It does not apply the exact policy to email follow-up, suggested replies, post-meeting follow-up, meetings, proposals, or presentations.

No database migration was needed.

## Files inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- `docs/quality/master_project_context_report.md`
- `docs/quality/41_conversation_meeting_workspace_ui_rebuild_report.md`
- `docs/quality/41b_chat_style_lead_conversation_timeline_report.md`
- `docs/quality/41c_conversation_chat_command_center_report.md`
- `docs/quality/41d_conversation_chat_height_command_loading_fix_report.md`
- current AI core/provider adapter, automation routes/services, communication timeline service, content quality service, Lead Automation UI, Conversation UI, and related API/type files

## Files changed

- `backend/src/services/ai/linkedinOutreachPolicy.ts` (new)
- `backend/src/services/ai/core.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `backend/src/services/accountAutomation.service.ts`
- `backend/src/routes/automation.routes.ts`
- `backend/src/routes/followups.routes.ts`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/types/automation.ts`
- `frontend/src/components/automation/OutreachDraftPanel.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `docs/quality/41e_outreach_generation_policy_upgrade_report.md`

## Shared prompt and policy changes

- Added one shared relationship classifier, LinkedIn prompt builder, and deterministic output inspector.
- Allowed relationship types are exactly `CUSTOMER`, `SALES_PARTNER`, and `INVESTOR`.
- Classification priority is explicit selected purpose, Lead Entry InoFit, selected Opportunity InoFit, Company InoFit, then verified B3 business evidence. Explicit purpose wins conflicts.
- Title, role, experience, education, LinkedIn wording, seniority, and similar profile keys are excluded from relationship evidence. P3 is passed only for silent adaptation of tone, language, formality, depth, CTA, length, vocabulary, and style.
- An unsupported/ambiguous relationship returns exactly `Relationship type needs review before outreach generation.` and does not call the AI provider.
- The prompt requires one complete LinkedIn message, `Hi [First Name],`, a relationship-specific tangible offer, the exact `As a free first step...` phrase once, no sentence beginning with `If`, 110–160 preferred words, 180 hard maximum, and the complete InoFamily signature.
- CUSTOMER, SALES_PARTNER, and INVESTOR each have separate offer/value boundaries and separate prohibited invention rules.
- Visible content may not contain relationship analysis, classification notes, alternatives, scores, or raw JSON.
- The first generated draft is inspected. A failed draft is regenerated once with concrete correction requirements. A second failure is rejected rather than exposed as a usable draft.
- Provider JSON remains an internal transport envelope only; the visible/editable value is the single `linkedin` message.

## Content Quality Gate changes

The deterministic gate now reuses the same LinkedIn inspector for `outreach_message` content and checks:

- exact `Hi [First Name],` opening;
- exact free-first-step phrase count;
- `Message 1`, `Message 2`, option/version labels, multiple greetings, or repeated signatures;
- sentences beginning with `If`;
- forbidden role/profile-led openings;
- raw JSON or internal classification notes;
- extra free-offer emphasis;
- 180-word hard maximum and 110–160 preferred range;
- exact complete signature;
- InoFamily capability/value in the message body;
- apparent mixing or drift between customer, partner, and investor objectives;
- existing placeholder, unsupported contact, unsupported claim, and copy-only checks.

LinkedIn outreach uses the 180-word hard gate while other existing channel limits remain unchanged. The deterministic metadata rule version is now `quality-gate-v2-linkedin-policy`.

## Affected generation paths

### Lead Automation

`/api/automation/outreach` and full account automation call the shared generator. An unclear relationship is recorded as `needs_review`/`pending_confirmation`, does not replace the lead message, and renders a clean relationship-review panel. Generated content remains editable and copyable.

### Conversation create outreach

`generateOutreachDraft` enriches the shared generator with lead P3, B3, Lead/Company InoFit, selected opportunity fields, and recent lead/company source evidence. A successful result becomes a reviewable `communication_event` with policy metadata. An unclear relationship becomes a clean command error; no generic draft is persisted.

### Conversation “what should I send”

For LinkedIn, an existing draft is recommended only when it already carries `linkedin-relationship-aware-v1`. Older LinkedIn drafts go through explicit shared generation. Non-LinkedIn current-draft behavior is preserved.

### Improve/rewrite

The improve route now passes the selected channel. LinkedIn improvement calls the same classifier, prompt builder, inspector, regeneration rule, and signature/length controls. Email and WhatsApp improvement retain their previous channel behavior.

## Manual test cases

All names and contexts below were synthetic policy fixtures; no local private lead content or secrets were included.

| Case | Classification observation | Output observation | Result |
| --- | --- | --- | --- |
| CUSTOMER | Explicit purpose classified `CUSTOMER`, high confidence | Synthetic System Fit Plan message, 129 words, one free phrase, complete signature, no `If`, no alternatives | PASS, no blocked items or warnings |
| SALES_PARTNER | Explicit selected opportunity classified `SALES_PARTNER`, high confidence | Synthetic Client Solution Fit Note message, 132 words, no invented commercial terms, no mixed investor objective | PASS, no blocked items or warnings |
| INVESTOR | Opportunity/InoFit language classified `INVESTOR`, medium confidence | Synthetic Investment & Growth Brief message, 131 words, no valuation/traction/ROI invention, no partner objective | PASS, no blocked items or warnings |
| Unclear relationship | Synthetic lead name plus investor-like job title only | Classifier returned no relationship and `reviewRequired: true`; title did not cause investor classification | PASS |
| Multiple messages | Synthetic content contained two greetings and two signatures | Inspector reported more than one outreach message | PASS, blocked |
| Forbidden sentence/free offer | Synthetic content began a sentence with `If`, omitted the exact phrase, and used `free consultation` | Inspector reported all three violations | PASS, blocked |
| Deterministic quality gate | Valid 126-word CUSTOMER fixture versus invalid short fixture | Valid fixture scored 100/passed; invalid fixture was blocked for the shared policy violations | PASS |

API observations:

- `POST /api/automation/outreach` with a synthetic ambiguous LinkedIn context returned HTTP success with empty message fields, `relationshipReviewRequired: true`, and the exact review-needed message. No model call or database write was needed.
- `POST /api/ai/improve-message` with the same ambiguous context returned HTTP 400 with the exact review-needed message. The Conversation error adapter renders that message without classification evidence or model reasoning.
- Static call-site audit confirmed that Lead Automation, full account automation, and Conversation outreach creation all route to `generateSelectedOutreachAutomation`; LinkedIn improve routes to the same shared policy helper.
- In-app browser verification confirmed the Lead Automation and Conversation workspaces still load after the change, Conversation loading-state work from 41D remains present, and the browser was returned to the Conversation workspace with its temporary responsive viewport override removed.

A live provider generation was intentionally not used for these fixtures: the policy prompt, internal regeneration, output inspector, quality gate, ambiguous API behavior, UI adapters, and compiled contracts were verified without spending provider capacity or persisting synthetic outreach to the local CRM.

## Safety verification

- No AI runs on page load or keystroke.
- All generation and improvement remain explicit user actions with visible 41D loading states.
- Generated output remains editable/reviewable before use.
- LinkedIn and WhatsApp remain copy/manual-send only; no send endpoint or auto-send behavior was added.
- Gmail and Google object confirmation behavior was not weakened or changed.
- No raw JSON, classification analysis, P3 summary, or `[object Object]` is rendered as the message.
- No destructive database operation or migration was introduced.
- `WebAdress` was not renamed.
- `.env.local` was not inspected or exposed.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No Git command was run.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

Backend TypeScript check/build passed. Frontend production builds transformed 1,696 modules.

## Known risks

- Relationship classification intentionally stops for review when evidence is weak. Records with old, generic message categories may require the user to confirm a purpose before generation.
- The inspector uses conservative textual heuristics for mixed objectives. Model output that is safe but unusually worded may be regenerated or rejected for manual correction.
- Provider availability and output quality remain external dependencies. The second failed policy attempt is rejected rather than displayed as ready-to-use content.
- Older stored LinkedIn drafts are not silently rewritten. Conversation only treats a draft as current-policy output when it carries the new policy version.

## Deferred items

- A dedicated user-facing relationship-purpose selector for records whose stored InoFit/opportunity evidence is unclear.
- A persistent batch audit/upgrade of historical LinkedIn drafts; no automatic rewrite was performed.
- Provider-specific live regression fixtures in a controlled non-production dataset.
- Changes to follow-up, reply, meeting, proposal, presentation, or Google-delivery policies outside this phase.
