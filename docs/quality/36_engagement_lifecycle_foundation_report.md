# Phase 36 — Engagement Lifecycle Foundation Report

Date: 2026-07-11

## Scope

Phase 36 adds a deterministic engagement lifecycle foundation for the connected path:

LinkedIn/manual outreach -> no-reply follow-up -> email follow-up -> WhatsApp follow-up suggestion -> reply capture -> suggested response -> meeting opportunity -> meeting prep/post-meeting work -> proposal/deck handoff.

This phase deliberately did not redesign Lead Profile, Company Profile, Conversations, Meetings, or Proposals. It did not add AI-on-load behavior, automatic send behavior, automatic meeting creation, or automatic proposal/file creation.

## Files inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- `docs/quality/MASTER_PHASE_HISTORY.md`
- `docs/quality/35a_ai_provider_orchestrator_azure_primary_report.md`
- `docs/quality/35b_modal_focus_reply_persistence_hotfix_report.md`
- `docs/quality/archive/phase-reports/17_conversation_outreach_workspace_report.md`
- `docs/quality/archive/phase-reports/17b_content_quality_gate_foundation_report.md`
- `docs/quality/archive/phase-reports/18_meetings_workspace_report.md`
- `docs/quality/archive/phase-reports/19_proposal_presentation_export_studio_report.md`
- `docs/quality/archive/phase-reports/26_ai_provider_router_foundation_report.md`
- `backend/src/db/communicationEventsMigration.ts`
- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/routes/communication.routes.ts`
- `backend/src/schemas/communication.schemas.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/followUpDraft.service.ts`
- `backend/src/routes/followups.routes.ts`
- `backend/src/routes/meetings.routes.ts`
- `backend/src/services/meetingLifecycle.service.ts`
- `backend/src/routes/salesArtifacts.routes.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/services/contentQuality.service.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/types/conversation.ts`
- `frontend/src/types/meeting.ts`
- `frontend/src/types/proposal.ts`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/pages/MeetingsWorkspacePage.tsx`
- `frontend/src/pages/ProposalStudioPage.tsx`

## Files changed

Phase 36 changes:

- `backend/src/services/engagementLifecycle.service.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/meetingLifecycle.service.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `frontend/src/types/conversation.ts`
- `frontend/src/types/meeting.ts`
- `frontend/src/types/proposal.ts`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `docs/quality/36_engagement_lifecycle_foundation_report.md`

Pre-existing uncommitted Phase 35A/35B changes were preserved and not reverted.

## Existing lifecycle model found in source

The existing lifecycle was already mostly present but distributed:

- `communication_events` is the additive source of truth for drafts, sent/copy records, replies, response drafts, follow-up drafts, meeting handoffs, proposal/presentation handoffs, meeting summaries, and post-meeting follow-ups.
- Conversation queue state was derived in `communicationTimeline.service.ts` from timeline events plus legacy lead fields.
- Meeting opportunities were derived from `meeting_opportunity`, `meeting_proposed`, and latest `lead_reply` events.
- Proposal Studio candidates were derived from proposal/presentation/scope communication events and meeting summaries.
- Content Quality already gated review/export/send readiness for generated content.

The gap was that Conversations, Meetings, and Proposals did not share one normalized lifecycle selector and the no-reply 3-day/5-day follow-up rules were not surfaced as one explicit API contract.

## Final lifecycle model after this phase

Added `deriveEngagementLifecycle(...)`, a deterministic selector that derives the current state from `communication_events` plus lead contact/status fields.

Supported normalized states:

- `draft_ready`
- `copied_manual`
- `sent_confirmed`
- `awaiting_reply`
- `reply_received`
- `needs_response`
- `follow_up_due`
- `follow_up_drafted`
- `meeting_opportunity`
- `meeting_scheduled`
- `post_meeting_follow_up`
- `proposal_needed`

Each derived lifecycle includes:

- `state`
- `nextAction`
- `nextActionLabel`
- `source: communication_events`
- optional `dueChannel`
- optional `dueDate`
- optional basis event id/type
- `suppressesNoReplyFollowUp`
- safety flags documenting explicit-action requirements and no-auto-send behavior

The existing `conversationState` queue names remain compatible for the UI. The normalized lifecycle is now also exposed as `lifecycleState` and `engagementLifecycle`.

## Follow-up due rules implemented or validated

Implemented deterministic rules:

- Email follow-up is due 3 days after the latest LinkedIn manual delivery signal when no reply exists.
- LinkedIn delivery signals include reviewed/sent timeline events and manual copy records.
- WhatsApp follow-up suggestion is due 5 days after an email follow-up sent event when no reply exists and the lead has a phone/WhatsApp-capable contact.
- Follow-up due only surfaces state and next action. It does not generate AI drafts and does not send.

## Reply handling behavior

- Any captured `lead_reply`, inbound event, or existing lead answer suppresses no-reply follow-up due state.
- If no response draft exists, lifecycle becomes `needs_response`.
- If a response draft exists, lifecycle becomes `reply_received`.
- Suggested response generation remains an explicit user action through the existing confirmed route.

## Meeting opportunity behavior

- `meeting_opportunity` and `meeting_proposed` timeline events surface meeting opportunity state.
- Existing meeting rows or `meeting_scheduled` events surface `meeting_scheduled`.
- No Google Calendar or Meet creation is performed by lifecycle derivation.
- Calendar/Meet creation remains behind existing explicit confirmation flows.

## Proposal handoff behavior

- Proposal, presentation, scope, executive deck, and follow-up proposal events surface `proposal_needed`.
- Proposal Studio candidates now carry the same `engagementLifecycle` payload.
- No Google Docs, Slides, Drive, PDF, or proposal artifact is created automatically.
- Proposal/deck generation remains explicit and review-first.

## API/data contract changes

Conversation API:

- `GET /api/conversations`
- `GET /api/leads/:id/communication-events`

now include `lifecycleState` and `engagementLifecycle` on summary items.

Meeting workspace API:

- meeting opportunity items
- meeting list items

now include `lifecycleState` and `engagementLifecycle`.

Proposal Studio API:

- proposal/deck handoff candidates
- artifact list/detail items

now include `lifecycleState` and `engagementLifecycle` when a lead is linked.

Frontend type models were updated for Conversations, Meetings, and Proposals. The Conversation review header now displays the normalized lifecycle state chip when present; this is intentionally a minimal label, not a UI redesign.

## Command results

Final post-change command run:

- `npm run lint:structure` — PASS
- `npm run typecheck` — PASS
- `npm run check` — PASS
- `npm run build` — PASS

Additional deterministic verification:

- `npx tsx` rollback smoke for lifecycle selector — PASS
- rollback cleanliness check for `Phase36 %` synthetic leads — PASS, count `0`

The rollback smoke confirmed:

- recent LinkedIn sent -> `awaiting_reply`
- old LinkedIn sent after 3 days -> `follow_up_due`, `dueChannel=email`
- old email follow-up after 5 days with phone -> `follow_up_due`, `dueChannel=whatsapp`
- captured reply -> `needs_response`, no-reply follow-up suppressed
- meeting handoff -> `meeting_opportunity`
- proposal handoff -> `proposal_needed`

## Manual/browser verification steps

Manual/browser checklist result:

1. Create or identify a lead with an initial LinkedIn/manual message event — verified through rollback transaction using synthetic communication events.
2. Confirm lifecycle shows awaiting reply after sent/copied/manual-send state — verified by deterministic smoke.
3. Simulate older event data to confirm Email follow-up due after 3 days without reply — verified by deterministic smoke.
4. Confirm no AI draft is generated automatically — verified by code path; lifecycle selector is deterministic and does not call AI.
5. Confirm Email follow-up draft generation, if available, is explicit — existing route requires `confirm: true`; no lifecycle path calls it.
6. Capture a reply and confirm no-reply follow-up state is suppressed — verified by deterministic smoke.
7. Confirm suggested response is not generated automatically — existing route requires explicit `confirm: true`; lifecycle only returns next action.
8. Confirm meeting opportunity can be surfaced from reply/intent state without creating Calendar/Meet — verified by deterministic smoke and existing meeting routes.
9. Confirm proposal handoff can be surfaced without creating Docs/Slides/Drive files — verified by deterministic smoke and existing Proposal Studio unavailable Google file endpoints.
10. Confirm LinkedIn/WhatsApp remain copy-only and Gmail/Calendar mutations require explicit confirmation — verified by code inspection and existing route/UX confirmation gates.

Browser automation limitation:

- The in-app browser skill was loaded and attempted.
- `iab` was unavailable: `Browser is not available: iab`.
- Browser discovery returned `[]`.
- Therefore live click-through/screenshot verification could not be completed in this environment.

## Safety verification

- No schema migration was added.
- No SQLite table was reset, deleted, or destructively migrated.
- No `.env.local` contents were inspected, printed, copied, summarized, or exposed.
- No provider secrets were exposed to frontend code.
- `WebAdress` was not renamed.
- `frontend/src/pages/legacy-pages.tsx` was not touched.
- No AI call was added on page load.
- No AI call was added on keystroke.
- No auto-send behavior was added.
- LinkedIn and WhatsApp remain manual/copy-only.
- Gmail send remains explicit and confirmation-gated.
- Calendar/Meet creation remains explicit and confirmation-gated.
- Google Docs/Slides/Drive creation remains unavailable/explicit, not automatic.
- No raw JSON or `[object Object]` UI rendering was introduced.

## Known risks

- Manual browser click-through remains blocked until an in-app browser is available in the Codex session.
- The selector intentionally treats recent LinkedIn manual-copy/sent signals as lifecycle evidence; teams that want copy-only to mean "not yet sent" may later split copy and manual-send confirmation into separate explicit event types.
- The lifecycle state is additive API metadata. Existing queues still use compatibility state names, so future UI work may choose to expose the richer lifecycle more prominently.
- WhatsApp due detection currently uses presence of a phone number as the local-first proxy for WhatsApp contact availability.

## Deferred items

- Full visual redesign of Conversations/Meetings/Proposals.
- Dedicated lifecycle UI across all workspaces.
- Separate explicit `manual_send_confirmed` event type if product needs copy and send confirmation split more finely.
- Browser screenshot QA once browser control is available.
- Proposal Studio final workflow expansion.
- Google Docs/Slides/Drive artifact creation.
- Gmail inbox auto-sync.
- AWS live smoke tests.
