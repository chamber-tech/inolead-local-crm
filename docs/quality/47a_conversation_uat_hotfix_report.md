# Phase 47A — Conversation UAT Hotfix Report

Date: 2026-07-16
Status: Complete with live browser UAT

## Scope

Focused release-candidate hotfix for three Conversation blockers:

1. Search/filter controls overlapping the scrollable lead list.
2. Command mode returning a generic next action instead of answering the typed lead question.
3. Conversation event timestamps using inconsistent UTC/server assumptions instead of the browser's local timezone.

No broad feature work, migration, destructive database operation, automatic AI call, automatic send, or external Google mutation was introduced.

## Files inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/master_project_context_report.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- `docs/quality/41c_conversation_chat_command_center_report.md`
- `docs/quality/41e_outreach_generation_policy_upgrade_report.md`
- `docs/quality/41f_conversation_usability_context_rail_report.md`
- `docs/quality/46_release_candidate_report.md`
- Current Conversation page, queue, thread, context rail, API, schemas, communication repository/service, Ask InoLead service, and Conversation styles

## Files changed

- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/routes/communication.routes.ts`
- `backend/src/schemas/communication.schemas.ts`
- `backend/src/services/askInoLead.service.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/components/messages/CommunicationTimeline.tsx`
- `frontend/src/components/messages/ConversationContextRail.tsx`
- `frontend/src/components/messages/ConversationQueueRail.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/styles/conversation-workspace.css`
- `frontend/src/utils/dateTime.ts` (new)
- `docs/quality/47a_conversation_uat_hotfix_report.md`

`frontend/src/pages/legacy-pages.tsx` was not changed. No schema migration was required.

## Search/filter layout fix

- The queue rail now declares three explicit grid rows: queue tabs, search/filter header, and the remaining scrollable lead list.
- Search/filter controls have their own opaque, clipped header layer above the list.
- Filter chips horizontally scroll within a bounded 27px lane and never paint over lead rows.
- The lead list owns the remaining height and scrolls vertically with horizontal overflow disabled.
- Lead rows have a strict 104px height, internal containment, and bounded/clamped name, company, event, chip, and next-action content.
- Selected/pinned lead styling remains within the row and does not collide with filters.
- Stable `data-conversation-queue`, `data-conversation-filter`, and `data-conversation-lead-id` hooks plus `aria-pressed` make the real queue/filter states directly testable without changing behavior.

Final geometry measurements:

| CSS viewport | Search/filter vs list overlap | Adjacent row overlap | Internal row overflow | Page X overflow | First row height |
| --- | --- | --- | --- | ---: | ---: |
| 1439×900 (1440 target) | none | none | 0 | 0px | 104px |
| 1278×800 (1280 target) | none | none | 0 | 0px | 104px |
| 1024×766 (1024 target) | none | none | 0 | 0px | 104px |

Live company search for `Unique Food Solution` returned only Rami Al Lawati. Applying `Needs response` retained that row, set the chip's `aria-pressed` state to `true`, and confirmed that queue + chip + search compose.

## AI command intent and answer fix

The command router now distinguishes:

1. `info_question`
2. `latest_status`
3. `message_recommendation`
4. `rewrite_improve`
5. `follow_up_generation`
6. `meeting_or_proposal_action`
7. explicit `outreach_generation`

English and Persian patterns are supported for the UAT commands. Unknown informational questions fall through to selected-lead Ask InoLead instead of the next-action generator.

Selected-lead answers are now question-aware:

- identity questions include name, role, company, a safe P3/persona context summary, conversation stage, latest event, and recommended next step;
- latest-status questions include stage, latest event, active-draft presence, reply count, and next action;
- Persian informational questions receive Persian operational wording where practical;
- the answer and bubble explicitly state that no record changed and no message was sent;
- raw P3/B3 JSON and model reasoning are not exposed.

Message recommendation behavior remains review-first:

- a suitable current-policy draft is surfaced in the `InoLead suggestion` bubble as recommended reviewable content;
- no duplicate record is created in that case;
- missing/outdated draft generation still requires the explicit command button;
- rewrite/improve requires an existing draft, preserves the original, and uses the existing reviewable improvement path;
- meeting/proposal commands only open protected workspaces.

### Real command verification

For Rami Al Lawati:

- `who is this lead?` rendered the operator command and an `InoLead answer` containing name, title, company, persona context, awaiting-reply stage, latest copied event, next step, and no-mutation wording.
- `این لید کیه؟` rendered a Persian answer with the same grounded lead/company/status context.
- `آخرین وضعیت این لید چیه؟` reported awaiting reply, latest copied event, no active draft, zero recorded lead replies, and the next action.
- Communication-event count was 2 before and after the three pure Q&A calls.

For Khalifa Al-Habsi:

- `چه پیامی باید بفرستم؟` surfaced the existing current-policy LinkedIn draft inside an `InoLead suggestion` bubble with `Reviewable · not sent` state.
- Communication-event count remained 5 before and after the recommendation command.

Loading bubbles remained visible during command execution. No AI request occurs on typing or page load.

## Local time recording and display fix

Added one shared frontend utility that:

- treats SQLite `YYYY-MM-DD HH:mm:ss` values as canonical UTC;
- formats all Conversation timestamps with the browser's own `Intl.DateTimeFormat` timezone;
- creates local date-separator keys instead of using UTC `toISOString()` day keys;
- safely falls back for missing/invalid values;
- selects the most precise occurrence timestamp from event metadata before legacy sent/created time.

Conversation thread bubbles, copy/manual-delivery rows, the reusable communication timeline, right-rail timeline snapshots, follow-up drafts, and system/handoff cards now use the shared formatter.

New frontend Conversation mutations attach:

- `clientOccurredAt`
- `clientTimeZone`
- `clientUtcOffsetMinutes`

The backend validates these values, stores them in existing `metadata_json`, and adds `serverReceivedAt`. No timezone columns or migration were added. Mark-sent records now keep the precise canonical occurrence time on the communication event while legacy lead/follow-up date fields retain their required local calendar date.

Historical records are not rewritten. Parseable legacy SQLite timestamps are interpreted as UTC and displayed in the browser timezone. Meeting scheduled/proposed timezone semantics were not changed.

### Real local-time verification

A controlled copy-only action on Khalifa Al-Habsi's current draft created one local `message_copied` event and no external delivery.

- Browser clock: `Thu Jul 16 2026 11:34:41 GMT+0330`, timezone `Asia/Tehran`, offset `-210`.
- Delivery row: `Jul 16, 11:34 AM`.
- Timeline snapshot: `Copied for manual LinkedIn delivery · Jul 16, 11:34 AM`.
- Stored metadata: `clientTimeZone: Asia/Tehran`, `clientUtcOffsetMinutes: -210`, canonical UTC `clientOccurredAt`, and separate `serverReceivedAt`.

Historical checks also showed existing copy/sent events converted to local time and Hilal Al Ghannami's follow-up draft as `Email · Jul 5, 01:38 PM` with a local `Jul 5, 2026` separator.

## Safety verification

- No AI on page load or keystroke.
- Pure Q&A is session-only and did not create/update communication records.
- The only UAT write was one intentional local copy-log event; it sent nothing externally.
- No auto-send.
- LinkedIn and WhatsApp remain copy/manual-send only.
- Gmail remains reviewed-content plus explicit final confirmation only.
- No Calendar, Meet, Docs, Slides, Drive, or Gmail mutation was executed.
- No raw JSON or `[object Object]` rendered.
- No database reset, deletion, destructive migration, or migration of any kind.
- `WebAdress` was not changed.
- `.env.local` was not inspected or exposed.
- No secret/token was added to frontend code.
- No Git command or commit was used.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

Backend TypeScript checks/build passed. Final frontend production builds transformed 1,698 modules.

## Manual browser verification

- 1440×900 target: no search/filter overlap, row overlap, internal row overflow, or horizontal overflow.
- 1280×800 target: same results.
- 1024×768 target: same results; context rail remains intentionally hidden at this breakpoint.
- Search by company and composed chip filter passed.
- Selected lead remained explicit and bounded.
- All four required command examples rendered inside the thread with correct labels and behavior.
- Copy/manual delivery, timeline snapshot, historical sent/copy, and follow-up timestamps rendered in browser local time.
- New copy event matched the browser clock to the minute.
- No raw JSON, `[object Object]`, console error, auto-send, or external mutation was observed.

## Known risks

- Ask InoLead remains deterministic/local-data-first; answer quality depends on stored Lead, P3, company, and communication-event quality.
- Pure Q&A turns remain session-only and clear on lead change/refresh.
- Legacy date-only timestamps do not contain a recoverable original clock time and therefore remain day-level evidence.
- SQLite `CURRENT_TIMESTAMP` is treated as UTC, matching the current database writer. Imported third-party naive timestamps with different undocumented semantics may still require source-specific normalization.
- The in-app browser screenshot surface tiles its viewport; visual verification therefore used live DOM geometry, hit testing, interaction states, and rendered viewport inspection rather than storing the tiled image as canonical evidence.

## Deferred items

- Persistent assistant Q&A history.
- Automatic timezone backfill or destructive rewrite of historical events.
- Virtualized lead list for substantially larger datasets.
- Automatic inbound reply ingestion or external send/scheduling behavior.
- Any unrelated Dashboard, Lead, Company, Meeting, Proposal, Settings, Audit, or legacy-page redesign.
