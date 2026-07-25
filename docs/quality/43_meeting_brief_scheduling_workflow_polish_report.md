# Phase 43 Report — Meeting Brief & Scheduling Workflow Polish

Date: 2026-07-16

## Scope

Completed the Meetings pre-meeting and post-meeting command workflow from meeting opportunity through a real local Proposal Studio handoff. The work reused the existing local meeting lifecycle and added clearer scheduling paths, structured editable/versioned Meeting Briefs, explicit brief quality controls, improved summary structure, copy-only follow-up guidance, reliable stale-state logic, and meeting-context handoff validation.

No Google Calendar, Meet, Gmail, Docs, Slides, or Drive object was created. No destructive data operation, database reset, or secret inspection occurred.

## Files Inspected

- Project instructions and current Phase 41F/42 reports.
- `frontend/src/pages/MeetingsWorkspacePage.tsx`
- `frontend/src/components/meetings/*`
- `frontend/src/api/meetings.api.ts`
- `frontend/src/types/meeting.ts`
- `frontend/src/styles/meetings-workspace.css`
- `backend/src/routes/meetings.routes.ts`
- `backend/src/services/meetingLifecycle.service.ts`
- `backend/src/services/briefs/meetingPrepBrief.service.ts`
- `backend/src/schemas/meetingLifecycle.schemas.ts`
- `backend/src/db/meetingLifecycleMigration.ts`
- `backend/src/db/repositories/decisionBriefs.repo.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- Proposal Studio meeting handoff integration from Phase 42.

## Existing Architecture Found

- Meeting opportunities and captured replies already entered a local meeting workspace.
- Proposed-time events, manual schedules, protected Google Calendar/Meet schedules, briefs, brief reviews, transcripts, summaries, follow-ups, and commercial handoffs already had backend support.
- Brief generation was explicit, but its UI was read-only and full-refresh oriented.
- Brief stale detection only considered meeting-row updates and did not distinguish conversation changes from post-meeting lifecycle updates.
- Meeting summaries were editable but did not present all required decision fields clearly.
- Post-meeting follow-up used the shared communication timeline and Content Quality Gate.

## Files Changed

- `backend/src/schemas/meetingLifecycle.schemas.ts`
- `backend/src/routes/meetings.routes.ts`
- `backend/src/services/meetingLifecycle.service.ts`
- `backend/src/services/briefs/meetingPrepBrief.service.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `frontend/src/api/meetings.api.ts`
- `frontend/src/types/meeting.ts`
- `frontend/src/pages/MeetingsWorkspacePage.tsx`
- `frontend/src/components/meetings/MeetingDrawers.tsx`
- `frontend/src/components/meetings/MeetingReviewPanel.tsx`
- `frontend/src/components/meetings/MeetingContextRail.tsx`
- `frontend/src/styles/meetings-workspace.css`
- `docs/quality/43_meeting_brief_scheduling_workflow_polish_report.md`

## Scheduling / Proposal Decisions

- Added a visible three-path scheduling decision card: Propose times, Manual schedule, and Google Calendar.
- Manual and Calendar entry points open the same reviewed schedule form in the selected mode.
- The form shows objective, date/time, timezone, type, attendee email, location, description, notes, final action meaning, and invitation/Meet confirmations.
- Google Meet remains unchecked by default.
- Calendar attendee invitations and Meet creation remain protected by schema validation and a final browser confirmation.
- Proposed times remain a record-only action with a rendered message preview and timezone guidance.

## Meeting Brief Decisions

The generated brief now includes explicit structured sections for:

- Meeting objective
- Attendees and context
- Why this meeting matters
- Lead/account summary
- Conversation history summary
- Likely interest / need
- Recommended agenda
- Key talking points
- Questions to ask
- Risks / avoid
- Assets to prepare
- Suggested next step
- Internal notes

Existing compatibility fields remain readable. P3 is used silently for preparation depth and is not dumped into the UI.

The Brief drawer now provides:

- editable text/list sections
- Save edits as a new decision-brief row/version
- Improve one section while preserving all others
- full regeneration with confirmation
- explicit deterministic quality check
- Mark reviewed
- Copy agenda
- Copy prep notes
- visible source-context explanation and quality/state chips

No migration was required. New brief versions use existing additive `decision_briefs` rows, expiring the prior active version without deleting it.

## Brief State and Quality Decisions

- Brief state supports missing, blocked, stale, ready, and reviewed.
- Meaningful lead communication changes can stale a scheduled meeting brief.
- Meeting-held, summary, follow-up, and handoff events no longer incorrectly stale a reviewed pre-meeting brief or move a post-meeting record back into prep.
- Added deterministic Meeting Brief checks for required objective and agenda, with guidance for questions and next step.
- ISO dates and times are excluded from phone-number detection, preventing false Content Quality blocks.
- Blocked briefs cannot be marked reviewed.

## Meeting Notes / Transcript Decisions

- Notes and transcripts remain explicit paste/import actions.
- Raw text storage remains opt-in.
- The verified workflow stored only an excerpt; `rawStorageConfirmed` remained false.
- No automatic transcript source or external file mutation was added.

## Meeting Summary Decisions

The review form now explicitly presents:

- what was discussed
- confirmed needs
- open questions
- risks/objections
- commitments
- assets/documents requested
- next step
- follow-up date
- internal notes
- proposal/presentation recommendation

Summary generation remains explicit and source-dependent. Reviewed summaries pass the existing deterministic gate before final save.

## Post-meeting Follow-up Decisions

- Follow-up generation remains explicit and appears in the shared Conversation timeline.
- Email guidance states that Gmail sending remains in the protected Conversation flow.
- LinkedIn and WhatsApp explicitly state copy-only/manual delivery.
- Copy for manual delivery is available for LinkedIn/WhatsApp.
- Mark sent only records a manual delivery after confirmation; it does not send.
- Blocked quality cannot be reviewed; warnings require an explicit browser confirmation/override.
- Follow-up quality is given confirmed meeting context so legitimate “thank you for meeting” language is not falsely treated as an unsupported prior relationship.

## Proposal Studio Handoff Decisions

- A reviewed summary enables an explicit Proposal opportunity handoff.
- Navigation passes meeting ID, lead, company, and source communication event to Proposal Studio.
- Proposal Studio reads the existing Meeting Brief and latest Meeting Summary as source context and generates nothing automatically.
- Phase 42 candidate logic now avoids duplicate summary and handoff candidates for the same meeting.

## Meeting Context Rail

The rail now shows live widgets for:

- meeting stage
- latest reply
- meeting/brief readiness
- lead angle
- account opportunity
- InoFit readiness
- handoff/proposal readiness
- missing inputs including P3/B3/InoFit/brief
- recent combined timeline

No AI runs in the rail.

## Real Local Workflow Verification

A safe local record named `Phase 43 Local Workflow QA` was progressed through the full workflow:

1. Proposed a candidate time from a live meeting opportunity.
2. Created a local meeting record; no Calendar event or Meet link was created.
3. Explicitly generated a structured Meeting Brief.
4. Edited and saved a new Brief version.
5. Ran deterministic quality and received Passed.
6. Marked the Brief reviewed.
7. Marked the meeting held.
8. Explicitly pasted meeting notes with raw storage disabled.
9. Explicitly generated and saved a reviewed Meeting Summary.
10. Explicitly generated a LinkedIn follow-up, reviewed it with quality guidance, and copied it for manual delivery; it was not sent.
11. Recorded a Proposal opportunity handoff.
12. Opened Proposal Studio and verified the selected source was `MEETING SOURCE`, linked to Jamal Al Hadi / Ministry of Housing & Urban Planning - Oman.

The meeting remains as a non-destructive local handoff-stage QA record. It was not deleted or reset.

## Manual Browser Verification

- Meetings page opened with live local queues.
- Needs meeting item exposed all three scheduling paths.
- Proposed-time form recorded a time and showed record-only messaging.
- Manual schedule created only a local record.
- Google Calendar path showed explicit confirmation language; Calendar was connected, Meet was unchecked by default, and the create action was not executed.
- Brief generated explicitly with visible loading/notice state.
- Brief sections were editable; save, quality check, review, agenda copy, and prep-note copy controls were visible.
- Notes/transcript import was explicit.
- Summary generation and reviewed save completed.
- LinkedIn follow-up generation, review, and copy-only behavior completed.
- Meeting handoff opened Proposal Studio with meeting context.
- 1440x900: three-column command workspace, no horizontal overflow.
- 1280x800: compact three-column workspace, no horizontal overflow.
- 1024x768: responsive two-column workspace/context placement, no horizontal overflow.
- No raw JSON or `[object Object]` appeared at any tested width.

## Safety Verification

- No `.env.local` or secrets were read.
- `WebAdress` was not changed.
- No migration was added.
- No SQLite data was deleted or reset.
- No AI ran on page load or keystroke.
- No automatic transcript ingestion occurred.
- No auto-send occurred.
- LinkedIn/WhatsApp remained copy-only.
- Gmail remained confirmation-only in Conversation.
- Calendar/Meet creation remained final-confirmation-only.
- No Google/Gmail/Calendar/Meet/Docs/Slides/Drive mutation occurred during QA.

## Required Command Results

- `npm run lint:structure` — Pass
- `npm run typecheck` — Pass
- `npm run check` — Pass
- `npm run build` — Pass

Frontend production builds transformed 1696 modules.

## Known Risks

- The local workflow generated several draft follow-up timeline entries while a date false-positive in quality detection was diagnosed; all remain non-sent and reviewable.
- Gmail delivery is intentionally not duplicated inside Meetings; the reviewed draft is handed to the existing Conversation confirmation workflow.
- Brief section “improvement” is a conservative reviewable refinement version, not an automatic overwrite.
- No external Calendar/Meet mutation was executed in QA, by design.

## Deferred Work

- Rich transcript excerpt selection and side-by-side summary provenance.
- Dedicated visual diff between Meeting Brief versions.
- Optional Gmail handoff shortcut that opens the existing Conversation confirmation dialog without adding a second send implementation.
- External Calendar/Meet integration testing only with explicit user authorization.

## Acceptance Decision

Phase 43 is complete. Meetings now supports a clear scheduling decision, structured editable and quality-gated Briefs, explicit notes and summaries, safe post-meeting follow-up, and a verified local meeting-to-Proposal Studio workflow without any external mutation.
