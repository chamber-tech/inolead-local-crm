# Phase 50B — Conversation Event Edit / Remove / Restore

Date: 2026-07-20
Status: Complete with live browser verification

## Scope

Phase 50B adds non-destructive correction controls to the Conversation workspace. Outreach drafts, response/follow-up drafts, captured replies, locally marked-sent messages, and manual-copy delivery records can now be edited, removed from the active conversation, and restored without deleting their `communication_events` rows. Gmail records remain local-correction-only and are never presented as remotely unsent.

## Files inspected

- Project instructions, master context, current status/index, master context report
- Phase 41C, Phase 47B, and Phase 50A reports
- Communication event migration, repository, schemas, routes, timeline service
- Engagement lifecycle and follow-up routes/services
- Content Quality service/repository
- Conversation API, types, page, review panel, message drawers, context rail, calendar, and styles

## Files changed

- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/db/repositories/contentQualityChecks.repo.ts`
- `backend/src/schemas/communication.schemas.ts`
- `backend/src/routes/communication.routes.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/services/engagementLifecycle.service.ts`
- `backend/src/services/contentQuality.service.ts`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/types/conversation.ts`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/components/messages/MessageReviewDrawer.tsx`
- `frontend/src/styles/conversation-workspace.css`
- `docs/quality/50b_conversation_event_edit_remove_restore_report.md`

No migration or destructive SQL operation was added.

## Event correction model

The existing `metadata_json` field is reused. Corrections record allow-listed metadata including removal/restoration timestamps and reasons, user-confirmed correction type, prior status/current-draft/response flags, original content snapshots, edit reason, and a bounded correction-history list.

- Remove sets `isRemovedFromActiveThread=true`, clears active lifecycle flags, and preserves the row.
- Restore sets the event active again and restores safe prior state. A restored draft becomes current only when it does not conflict with another current draft.
- Edit stores the previous subject/body/summary/channel snapshot and marks the event `Edited`.
- Draft edits reset the draft to review-required; existing content-hash behavior makes prior quality results stale.
- Active timeline responses return active events separately from `removedEvents`.
- The UI hides removed events by default and exposes an explicit correction-history toggle and restore flow.

## Edit behavior

- Draft, outbound, sent-local-record, captured reply, and manual delivery note actions remain available after Mark sent.
- Sent-content editing displays a local-only warning and cannot change external content.
- Captured replies use the same audit-preserving editor.
- Manual copy records can correct their local note/channel metadata.
- AI generation metadata remains on the event; editing does not silently regenerate content.

## Remove / restore / undo behavior

New explicit endpoints:

- `POST /api/communication-events/:id/edit`
- `POST /api/communication-events/:id/remove`
- `POST /api/communication-events/:id/restore`
- `POST /api/communication-events/:id/undo-sent`

Remove and undo-sent require confirmation and allow an optional reason. Undo-sent is limited to the local CRM mark and is rejected for Gmail delivery records. Gmail sent records can be hidden from the local active thread or locally corrected, but the UI and backend never claim to unsend the email.

## Lifecycle and follow-up recalculation

All Conversation summaries and lifecycle classification now use active events only. The classifier also defensively ignores any event carrying removal metadata. After edit/remove/restore/undo, the selected lead is refreshed by ID and the lead's local lifecycle projection (`date_msg_sent`, `date_to_followup`, reply text, and operational status) is recomputed from active `communication_events`.

Removed quality checks remain in history but are excluded from active issue queues. Prior-relationship quality context also excludes removed communication events.

Correction timestamps are stored separately from the original occurrence timestamp. Browser QA initially exposed a regression where restore time could replace the delivery time and move the follow-up deadline; this was fixed and reverified. The restored Qaboos event returned to its original Jul 21, 02:08 PM follow-up deadline rather than the correction-time deadline.

## Channel safety

- LinkedIn/WhatsApp remain manual copy-only.
- Gmail remains explicit-confirmation-only and cannot be remotely unsent from this workflow.
- No AI runs on load, edit, remove, restore, or keystroke.
- No external message, Google event, or Google file mutation is triggered.
- No hard delete, SQLite reset, or migration occurred.

## Manual browser verification

Live browser QA covered:

- Edited a current AI response draft, observed the `Edited` label and stale quality state, then restored its original wording.
- Removed that draft from the active thread, observed correction history, and restored it.
- Edited a captured reply, observed the `Edited` label, then restored the original wording.
- Removed the captured reply: selected lead remained Mohammed Al-Ajmi; lifecycle changed from Needs response to Draft not sent; the reply disappeared from the active thread.
- Restored the reply: it returned to the active thread and lifecycle returned to Needs response.
- Removed Qaboos Al Said's manual-copy record and locally sent event: selected lead remained selected; lifecycle changed from Sent, waiting reply to Needs first message; follow-up guidance changed to Not scheduled.
- Opened the internal follow-up calendar and confirmed Qaboos was absent while the outbound events were removed.
- Restored both events and confirmed Sent, waiting reply plus the original Jul 21, 02:08 PM deadline returned.
- Confirm dialogs explained non-destructive behavior and external-delivery limitations.
- No raw JSON, `[object Object]`, console errors, or horizontal overflow was observed.
- Responsive checks covered 1440×900, 1280×800, and 1024×768 targets.

QA edits restored the original visible content. Correction metadata/history intentionally remains as the audit trail.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS — backend and frontend production builds; 1700 frontend modules transformed |

## Known risks

- Legacy `outreach_events` and `followups` rows are historical append-only compatibility records. Active Conversation lifecycle/calendar truth is recomputed from active `communication_events`; Phase 50B does not destructively rewrite legacy history.
- Restoring a previously current draft when another draft of the same type/channel is current restores the event as active but not current, avoiding the existing uniqueness constraint.
- Other read models that query `communication_events` directly should adopt the same active-event predicate when correction-awareness is required.

## Deferred items

- A dedicated full-page audit ledger for correction metadata; the compact thread history is sufficient for this phase.
- Destructive cleanup of historical compatibility rows, which remains intentionally prohibited.
- External-channel edit/unsend operations.

## Completion decision

Phase 50B acceptance criteria are satisfied. Conversation corrections preserve original rows and history, active lifecycle/follow-up state recalculates correctly, removed events are hidden but restorable, quality state becomes stale after content edits, and external delivery safety boundaries remain intact.
