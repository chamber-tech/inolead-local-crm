# Phase 47B — Conversation Lifecycle Filters and Follow-up Calendar

Date: 2026-07-16
Status: Complete with live browser UAT

## Scope

This focused Conversation hotfix replaces generic operational queueing with a deterministic outreach lifecycle and adds an internal monthly follow-up calendar. The implementation derives all lifecycle and due-date state from existing `communication_events`; it adds no database migration, automatic AI work, automatic send, Google Calendar event, or external mutation.

## Files inspected

- project instructions, master context, current status/index, Phase 41F, Phase 46, and Phase 47A reports
- current communication event repository, lifecycle/timeline services, Conversation API/types/page/components/styles, and Phase 47A date-time utility

## Files changed

- `backend/src/services/engagementLifecycle.service.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `frontend/src/types/conversation.ts`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/messages/ConversationQueueRail.tsx`
- `frontend/src/components/messages/ConversationContextRail.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/components/messages/FollowUpCalendar.tsx` (new)
- `frontend/src/components/messages/index.ts`
- `frontend/src/styles/conversation-workspace.css`
- `docs/quality/47b_conversation_lifecycle_filters_followup_calendar_report.md`

`legacy-pages.tsx`, `WebAdress`, database schema, and stored CRM data were not changed.

## Lifecycle filter decisions

The queue now has one unambiguous primary lifecycle selector:

- All active
- Needs first message
- Draft not sent
- Sent, waiting reply
- Follow-up due
- Reply received
- Needs response
- Meeting opportunity
- Proposal / handoff
- Blocked / missing data

Quality, Email, LinkedIn, and Missing contact remain compact secondary refinements. Search still composes with the primary lifecycle and refinement. The selected lead is pinned when an action/filter moves it outside the selected lifecycle, rather than silently changing selection. Archived leads remain outside `/api/conversations`; therefore a Done/inactive lifecycle was not fabricated.

## Deterministic lifecycle classifier

The backend returns one `engagementLifecycle` summary per Conversation lead containing:

- primary state and compact label
- latest outbound and latest reply timestamps
- follow-up due timestamp/state and overdue-day count
- recommended channel and next action
- reply-after-outbound, response-draft, meeting, and proposal flags
- contact/intelligence/quality blockers
- explicit no-auto-send safety flags

Meaningful outbound includes confirmed outbound events, copied/manual delivery, Gmail sent, and follow-up sent/copied. Inbound reply types and inbound direction are recognized separately. A current draft after the latest outbound becomes Draft not sent. A later reply suppresses no-reply follow-up. Meeting/proposal flags remain filterable even when another urgent primary state wins. No AI participates in classification.

## Three-day follow-up rule

For every latest meaningful outbound:

`followUpDueAt = latestOutboundAt + 72 hours`

If no later inbound reply exists, the lead is waiting while the deadline is in the future, due today after the deadline is reached on the local day, or overdue afterward. A newer copied/sent follow-up becomes the new latest outbound and resets the three-day window. A later reply changes follow-up state to Answered and moves the primary lifecycle to Needs response.

Historical date-only events have no recoverable clock time. They remain local calendar dates and receive a date-only deadline three calendar days later, avoiding an invented timezone clock. Full Phase 47A timestamps remain canonical UTC instants.

## Follow-up calendar design

- `Calendar` opens an internal CRM drawer; it does not use Google Calendar.
- Current month is the default, with previous/next navigation.
- A 42-cell month grid highlights today and shows count badges per local date.
- Clicking a day shows lead, company, channel, due/upcoming/overdue status, next action, and a real Open conversation handler.
- Opening a lead returns to the existing Conversation workflow where Generate follow-up, Capture reply, and Review draft actions remain explicit.
- The footer states that no message or Google event is created.

## Right rail and lead rows

The right rail now uses the same backend lifecycle summary for current lifecycle, latest outbound/reply, recommended channel, deadline, upcoming/due/overdue/answered state, and the existing real next-action handlers. Rows show one compact lifecycle chip, channel, timestamp/deadline line, and short next action. Long warning sentences were removed from row chrome.

## Live browser verification

Live local data contained 123 active Conversation leads. Browser UAT verified:

- Needs first message: 35 matching leads; a selected non-matching lead remained visibly pinned.
- Draft not sent: 6 matching leads.
- Sent, waiting reply: 4 matching leads; Rami Al Lawati showed a Jul 16 outbound and Jul 19 local follow-up deadline.
- Follow-up due: live due/overdue leads were classified from the event deadline rather than legacy queue tags.
- Reply received / Needs response: Jamal Al Hadi appeared in Needs response and produced zero results when searched inside Follow-up due, confirming that a later reply cancels no-reply follow-up.
- A pure classifier check showed an old copied outbound as overdue, a newer copied follow-up resetting the deadline to three days later, and a later reply changing the result to Answered/Needs response.
- Search by `Oman Investment Authority` composed with Needs first message and returned matching company leads.
- The July 2026 calendar showed count badges, including 6 follow-ups on Jul 14; clicking the date showed the six real lead/company/channel/action rows.
- Calendar navigation moved July → August → July.
- Dr. Saif Al-Rawahi showed Latest outbound Jul 11, deadline Jul 14, Overdue 2d, LinkedIn, and the real Generate follow-up action in the right rail.
- Date-only historical values displayed consistently at local midnight; full timestamps used Phase 47A browser-local formatting.
- No raw JSON, `[object Object]`, console errors, external send, or Google mutation appeared.

Responsive checks covered the requested 1440×900, 1280×800, and 1024×768 target layouts. At each target the lifecycle header/search remained separated from the scrollable lead rows, row content stayed within its 104px boundary, and no page horizontal overflow appeared. At 1024px the secondary right rail remains intentionally hidden by the established Phase 41D breakpoint while lifecycle and calendar access remain available.

## Safety verification

- No AI on page load or keystroke.
- Calendar and filters are deterministic/read-only.
- No automatic follow-up creation or send.
- LinkedIn and WhatsApp remain copy/manual-only.
- Gmail remains reviewed-content plus explicit final confirmation.
- No Calendar, Meet, Docs, Slides, Drive, Gmail, or external calendar mutation was executed.
- No SQLite reset, deletion, migration, or stored-data rewrite.
- `.env.local` was not inspected; no secret/token was exposed.
- `WebAdress` and `legacy-pages.tsx` were unchanged.
- No Git command or commit was used.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS — backend build and 1,699-module frontend production build |

## Known risks

- Historical date-only outbound events cannot recover their original clock time; they intentionally retain calendar-day precision.
- Reply received and Needs response can overlap because both are useful operational views of the same inbound event; Needs response is the primary actionable state.
- Live due counts change naturally as the local clock crosses deadlines.
- The active Conversation endpoint excludes archived records, so Done/inactive is not exposed until a supported active-to-done communication state exists.

## Deferred items

- Automatic inbound synchronization, notifications, or background scheduling.
- Persistent user-configurable follow-up window/overdue threshold.
- External calendar export or Google Calendar integration.
- Any unrelated page redesign or automatic delivery behavior.
