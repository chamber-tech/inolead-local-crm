# Phase 41C — Conversation Chat Command Center

Date: 2026-07-13
Status: Complete with live browser verification

## Scope

Phase 41C upgrades the Phase 41B chronological Conversation thread into a lead-centric command center. The center chat is now the dominant work surface, empty threads provide first-action paths, Gmail uses a dedicated final-confirmation dialog, LinkedIn links are normalized safely, and the composer supports explicit draft, improvement, next-action, and selected-lead Ask InoLead operations.

The phase preserves `communication_events` as display truth. It does not add a migration, reset data, auto-send content, mutate Google services on page load, or change unrelated pages.

## Files inspected

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/master_project_context_report.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`
- `docs/quality/41_conversation_meeting_workspace_ui_rebuild_report.md`
- `docs/quality/41b_chat_style_lead_conversation_timeline_report.md`
- latest Phase 40B/40C Lead and Company UI reports
- current Conversation page, message components, API clients, types, and styles
- current communication, Ask InoLead, Gmail, improvement, and quality backend routes/services
- shared Lead and Company contact-link renderers

## Files changed

- `backend/src/routes/ask.routes.ts`
- `backend/src/routes/followups.routes.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/askInoLead.service.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `frontend/src/api/command.api.ts`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/components/messages/ConversationContextRail.tsx`
- `frontend/src/components/leads/LeadProfileHeader.tsx`
- `frontend/src/components/leads/LeadIntelligenceChips.tsx`
- `frontend/src/components/companies/CompanyHero.tsx`
- `frontend/src/utils/externalLinks.ts`
- `frontend/src/styles/conversation-workspace.css`
- `docs/quality/41c_conversation_chat_command_center_report.md`

## Chat thread rendering model

- Stored `communication_events` remain the only chronological display stream.
- Message events render as operator, lead, draft, sent, response, or follow-up bubbles.
- Meeting, proposal, presentation, copy, quality, and other internal milestones render as compact system cards.
- Date separators show `Today` for the current local date and a readable calendar date otherwise.
- Draft labels explicitly say `Draft · not sent yet`.
- Gmail, manual-send, copied, legacy-email, reply, current-draft, and replaced-version states remain distinct.
- Legacy lead message text is no longer allowed to make an event-empty unsent thread appear to have a communication-event draft. The empty thread remains operational and truthful.
- Missing content, timestamps, channel values, and legacy metadata use safe fallbacks. Raw metadata is never rendered.

## LinkedIn URL normalization fix

Added shared `normalizeExternalUrl()` behavior:

- preserves existing `http://` and `https://` links;
- converts `linkedin.com/...` and `www.linkedin.com/...` to `https://...`;
- keeps external links on normal anchors with `target="_blank"` and `rel="noreferrer"`;
- is used by the Conversation context rail and the shared Lead/Company contact surfaces touched by this phase;
- does not change or rename `WebAdress`.

Live verification inspected a stored link as:

- href: `https://www.linkedin.com/in/moh-kh`
- target: `_blank`
- rel: `noreferrer`

The link therefore no longer becomes a local `127.0.0.1/www.linkedin...` route.

## Dominant center and Focus Chat

- Desktop grid is now a compact 210px queue rail, a flexible center thread, and a 250–278px supporting context rail.
- At the primary 1439px CSS viewport, the columns measured approximately 210px / 708px / 278px.
- `Focus chat` hides the right rail and expanded the tested center thread to approximately 994px.
- At the 1024px breakpoint, the context rail moves below the thread and Focus Chat is hidden because the two-column responsive layout already prioritizes the center.
- The 1278px and 1024px sampled layouts had no horizontal document overflow.

## Empty thread behavior

An event-empty selected lead now shows `No outreach yet` with:

- Create LinkedIn outreach
- Create email draft
- Capture lead reply
- Ask InoLead

Email creation is disabled when no recipient email exists. Draft generation occurs only after the explicit click and creates a reviewable `communication_event`; it does not send.

## Gmail send confirmation behavior

Email bubbles expose `Send by Gmail` only when the lead has an email address. The action opens a dedicated dialog rather than sending or using a one-line browser confirmation.

The dialog displays:

- To
- Subject
- sender context (`Connected Gmail account configured in Settings`)
- quality/review readiness
- body preview
- a final confirmation checkbox
- Cancel
- Confirm & send email

For an unreviewed email draft, the checkbox and final send button are disabled and a `Review & quality check` path is shown. For a reviewed draft, the user must still check the final confirmation box before sending. A successful send records `deliveryMethod: gmail` and `confirmed by user`; a failure keeps the draft and shows a clean dialog error.

Browser QA opened the Hilal Al Ghannami email confirmation dialog and verified the recipient, subject, sender, quality status, preview, disabled unreviewed controls, and cancel behavior. No email was sent.

## Composer and improvement behavior

The bottom zone has two explicit modes:

- Message: manually write and save a reviewable draft, explicitly generate a response/follow-up, or open quality review.
- Command: enter a selected-lead request and click `Ask / Generate`.

Suggested commands include:

- What should I say next?
- Make this warmer
- Create a short follow-up email
- Summarize this lead history

Command routing is explicit and conservative:

- outreach requests create a draft only;
- response/follow-up requests use the existing explicit generation flows;
- meeting and artifact requests open the existing workspaces and do not create external objects;
- rewrite/improvement requests create a new reviewable draft bubble and preserve sent content;
- information questions call selected-lead Ask InoLead.

Typing alone triggers no request. Browser QA typed `Make this warmer`, verified that only the `Ask / Generate` button became enabled, and cleared the text without running generation or changing data.

## Ask InoLead scoped behavior

The existing read-only Ask API now honors its validated `entityContext` for a selected lead. The deterministic answer uses:

- lead identity and role;
- company/account identity;
- P3 availability;
- B3 availability;
- InoFit availability;
- current communication-event counts;
- reply and active-draft state;
- stored priority action where available.

The answer appears as an InoLead insight card inside the thread. It cannot send, update records, or create Google objects.

Live verification for Majid AlAmri returned a card explicitly scoped to Majid AlAmri at Thawani Pay and stated that P3, B3, and InoFit context were used. It also stated that no record was changed and no message was sent.

## Right rail decisions

The right rail remains secondary and contains:

- Lead + account snapshot and normalized contact links
- Why this angle
- compact thread summary
- Quality gate
- Channel sequence
- Missing intelligence
- Next step
- explicit meeting/proposal/presentation handoff controls

It does not duplicate the full conversation thread. Its channel guidance continues to state that LinkedIn/WhatsApp are copy-only and Gmail requires confirmation.

## Safety verification

- No AI runs on page load or keystroke.
- Every generation/improvement action requires a button click.
- Generated or improved content becomes a draft and remains editable/reviewable.
- No message is auto-sent.
- LinkedIn and WhatsApp remain copy/manual-send only.
- Gmail requires reviewed state, a dedicated final dialog, and a final checkbox.
- Google Calendar, Meet, Docs, Slides, and Drive behavior was not made automatic.
- Ask InoLead is read-only and selected-lead scoped.
- No raw JSON, metadata dump, API payload, or `[object Object]` rendered in browser QA.
- `WebAdress` was not renamed or changed.
- No database reset, destructive migration, or migration of any kind was added.
- `.env.local` was not opened, inspected, printed, summarized, copied, or exposed.
- No secret or token was added to frontend code.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No Git command was run and no commit was created.

## Required command results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

The final frontend production builds transformed 1,696 modules. Backend TypeScript checks and production build passed.

## Manual visual verification

The running local frontend and backend were inspected with the in-app browser against real stored records. No QA action sent a message, created an external event/file, generated AI content, or saved a new communication event.

Verified cases:

- External LinkedIn link: normalized HTTPS href, `_blank`, and `noreferrer` confirmed.
- Empty lead thread: Majid AlAmri showed four operational first actions.
- Draft bubble: Mohammed AL-Shafie showed a LinkedIn draft, `Draft · not sent yet`, current-draft marker, quality state, and Edit/Improve/Quality/Copy/Mark sent actions.
- Sent/copied bubble: existing LinkedIn sent/manual-copy wording remained distinct.
- Email draft and Gmail dialog: Hilal Al Ghannami showed `Send by Gmail`; the dialog opened but final controls were disabled until review. It was cancelled without sending.
- Lead reply and suggested response: Ammar Al Jabri rendered four chronological bubbles (`outreach_sent`, two `lead_reply`, one `response_draft`) with three date separators and correct lead/operator alignment.
- Follow-up: follow-up queues and explicit generate controls remained available; no generation was run.
- System cards: Mohammed Al-khusaibi rendered four stored proposal/meeting/presentation handoff cards with existing workspace actions.
- Command composer: Message/Command modes, suggestion chips, channel guardrails, context indicator, and explicit Ask/Generate gate rendered.
- Scoped Ask InoLead: selected-lead insight card rendered with lead, company, P3/B3/InoFit, conversation state, and no-mutation wording.
- Focus Chat: right rail collapsed and center width increased to approximately 994px.
- Responsive widths: 1439×900, 1278×800, and 1024×766 CSS viewports reported zero document overflow.
- Browser console: no error-level messages.
- Raw-render check: no `[object Object]`.

The browser screenshot capture surface repeated the viewport in a tiled bitmap, so it was used only as supporting visual inspection and was not stored as canonical evidence. Live DOM, dimensions, interaction states, and the rendered viewport were inspected directly.

## Known risks

- The current data set contains no reviewed active email draft. QA therefore verified the complete dialog in its safe disabled/unreviewed state; the enabled final-send path was not clicked because that would send a real email.
- The Improve action passed typecheck/build and its visible action was verified, but it was not executed during QA to avoid an AI call and persistent draft mutation.
- Ask InoLead in this phase is deterministic and local-data-first. General free-form AI synthesis remains deliberately gated/deferred.
- The browser viewport controller uses an approximately 0.33 device-pixel ratio. Requested physical overrides produced measured CSS viewports of 1439×900, 1278×800, and 1024×766.

## Deferred items

- Gmail draft synchronization and inbound Gmail polling.
- Automatic reply ingestion from Gmail or social channels.
- Free-form AI synthesis beyond the deterministic selected-lead Ask response.
- Attachments, reactions, presence, sockets, and consumer-messenger features.
- Any automatic Google Calendar/Meet/Docs/Slides/Drive creation.
- Historical communication-event metadata backfill.
- Unrelated Dashboard, Lead, Company, Meetings, Proposal, Settings, or legacy-page redesign.
