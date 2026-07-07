# Phase 14 — Conversation & Outreach Workspace Report

## Scope

Phase 14 replaces the message-only view with a dedicated Conversation & Outreach Workspace. It covers message review, safe draft versioning, explicit send/copy tracking, manual reply capture, suggested-response drafting, no-reply follow-up drafting, communication history, and commercial handoffs.

The implementation is intentionally local-first and additive. Existing lead fields, lifecycle functions, Gmail routes, Google Sheets compatibility, and `WebAdress` behavior remain unchanged.

## Why This Became a Conversation Workspace

Outreach work is not only email composition. A useful operational surface must distinguish missing content, weak content, reviewed drafts, sent messages, replies, responses, follow-ups, and qualified commercial handoffs. The new workspace therefore treats communication as a lifecycle with a timeline instead of a single `msg` field.

## Files Changed

Backend additions:

- `backend/src/db/communicationEventsMigration.ts`
- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/routes/communication.routes.ts`
- `backend/src/schemas/communication.schemas.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/suggestedResponse.service.ts`
- `backend/src/services/followUpDraft.service.ts`

Backend updates:

- `backend/src/db.ts`
- `backend/src/app.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/aiClient.ts`

Frontend additions:

- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/messages/*`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/types/conversation.ts`
- `frontend/src/styles/conversation-workspace.css`

Frontend updates:

- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/styles/index.css`

## Components Created

- Three-zone conversation workspace
- Conversation queue rail and queue counts
- Conversation review panel
- Lead and company context rail
- Message quality panel
- Version-aware message review drawer
- Reply capture drawer
- Explicit suggested-response panel
- Explicit follow-up generator panel
- Communication timeline
- Search and channel filters
- Safe filtered-summary export

## Navigation

`Conversations` / `گفت‌وگوها` is a dedicated navigation destination. The existing `Emails` destination remains available as the raw Gmail surface; Conversations does not replace or alter Google integration settings.

## Communication Lifecycle

The workspace distinguishes:

- Needs Message
- Draft Available
- Needs Improvement
- Ready to Send
- Awaiting Reply
- Reply Received
- Needs Response
- Follow-up Needed
- Follow-up Drafted
- Commercial Handoff / Meeting Opportunity

AI-generated drafts remain `draft`. A human save marks a draft `reviewed`, which is the explicit transition to Ready to Send.

## Queue Logic

Queue state is deterministic and derived from legacy lead fields plus communication timeline truth. Missing Message and Weak Message use separate branches. Reply and follow-up states take precedence over draft quality, and archived leads remain outside the active workspace.

## Editable and Replaceable Outreach

Reviewed drafts can be edited and saved. Replacement requires a browser confirmation, records `replaced_event_id`, preserves the prior event, and creates a new current draft. Existing messages are never silently overwritten by AI generation.

## Reply Capture

The user can paste a reply and choose its channel. Saving creates a `lead_reply` event, updates the existing lead lifecycle through the current compatibility function, and marks the reply as needing a response.

## Suggested Response

Suggested responses are generated only after an explicit click. The prompt includes the captured reply, lead P3, company B3 context, InoFit, and outreach history. The result is saved as a review draft and is never sent automatically.

## No-Reply Follow-up

Follow-up generation is explicit and channel-aware. The UI recommends a real alternate channel when one exists and otherwise retains the original channel. Generated content is stored both in the additive timeline and the existing follow-up compatibility model.

## Communication Timeline

The additive `communication_events` table includes:

- `type`
- `metadata_json`
- `source`
- lead and company references
- direction, status, subject, body, summary, channel, sent time
- reply and replacement links
- current-draft and response-needed flags
- next action

The migration backfills legacy lead messages, replies, follow-up drafts/sends, and meetings with idempotent `NOT EXISTS` guards. Existing tables and fields are retained. UI rendering uses curated labels and summaries; raw JSON is never displayed.

## Future-Compatible Artifact Types

The model and validated API support these timeline types without implementing their generators:

- Proposal Requested
- Proposal Draft Created
- Proposal Sent
- Presentation Requested
- Presentation Draft Created
- Presentation Sent
- Brand Assets Added
- Meeting Transcript Imported
- Meeting Summary Draft Created
- Meeting Summary Saved
- Post-meeting Follow-up Drafted

`metadata_json` and `source` can later describe proposal, presentation, Google Slides, PDF export, logo, color palette, transcript, meeting summary, and post-meeting follow-up artifacts.

## Meeting / Proposal Handoff

The context rail provides:

- Meeting Opportunity
- Proposal Opportunity
- Presentation Needed

Each action requires confirmation and creates only a handoff event plus a lead next action. Metadata explicitly records `generationDeferred: true`. No proposal, presentation, Slides file, transcript summary, or meeting summary is generated.

## Message Quality

The existing deterministic message audit remains the source of Missing Message and Weak Message truth. The UI shows compact review reasons without converting the workspace into an alert-heavy surface.

## Gmail and Channel Behavior

- Gmail uses the existing `/google/gmail/send` route only.
- Gmail send requires an explicit confirmation and a reviewed email draft.
- LinkedIn and WhatsApp remain copy/manual-send workflows.
- Copy actions create timeline events.
- Mark Sent requires explicit confirmation and schedules existing follow-up behavior.
- No message is sent on page load or by background automation.

## Filters, Search, and Bulk Safety

Search covers lead, company, role, email, and next action. Channel filtering is local and immediate. The only bulk-style action exports the currently filtered summary as CSV. There is no bulk AI generation and no bulk send.

## APIs Added

- `GET /api/conversations`
- `GET /api/leads/:id/communication-events`
- `POST /api/leads/:id/communication-events`
- `PUT /api/communication-events/:id`
- `POST /api/communication-events/:id/replace`
- `POST /api/communication-events/:id/mark-sent`
- `POST /api/communication-events/:id/record-copy`
- `POST /api/leads/:id/replies`
- `POST /api/communication-events/:id/generate-response`
- `POST /api/leads/:id/generate-follow-up`
- `POST /api/leads/:id/generate-outreach`
- `POST /api/leads/:id/communication-handoff`

All mutations use Zod validation. AI routes require `confirm: true` and explicit user action.

## Migration Verification

- Migration ID: `2026-06-29-communication-events-v1`
- Existing database event count after migration: 44
- Duplicate current drafts: 0
- Migration row count after running migration twice: 1
- Active conversation rows: 59
- Observed queue distribution: Needs Improvement 1, Follow-up Needed 23, Needs Response 2, Awaiting Reply 16, Needs Message 17

## Manual Verification

Verified through compiled service and SQLite inspection:

- migration is additive and idempotent
- current-draft uniqueness is preserved
- legacy data remains present
- queue classification produces separate operational states
- future event type storage is unrestricted at the database layer and validated at the API layer
- no raw JSON renderer exists in the workspace
- Gmail and Google Sheets implementations were not modified

The in-app browser control connection was unavailable during final visual automation, so click-through and screenshot verification could not be completed in this run. The frontend production build and TypeScript checks passed; visual interaction remains the main residual verification item.

## Command Results

- `npm run lint:structure` — PASS
- `npm run typecheck` — PASS
- `npm run check` — PASS
- `npm run build` — PASS

## Known Risks

- Communication state is compatibility-derived from both timeline events and legacy lead fields until a later migration makes the timeline authoritative.
- Gmail does not currently expose a draft-creation route; Phase 14 supports explicit send through the existing route and manual copy workflows.
- The deterministic quality audit may mark a strong short message for review when company or role wording differs from stored text.
- Final browser screenshot verification remains outstanding because the in-app browser controller was unavailable.

## Deliberately Deferred

Phase 15:

- Meetings workspace expansion
- pre-meeting brief workflow
- post-meeting summary workflow
- optional Google Meet transcript workflow
- AI meeting summary generation

Phase 16:

- proposal generation
- presentation/deck generation
- Google Slides creation
- logo and color-palette asset workflow
- PDF/Slides export studio
- artifact attachment to lead/company timeline

Phase 14 contains only future-compatible event types and safe handoffs for those workflows.
