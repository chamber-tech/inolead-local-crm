# Phase 35B — P0 Modal Focus and Reply Persistence Hotfix

Date: 2026-07-09

## Scope

Minimal hotfix for two P0 defects:

1. Modal and drawer inputs losing focus to the close button after controlled-input state updates.
2. Captured replies not remaining visibly selected in Conversations and not appearing on Lead Profile.

No AI provider routing, broad engagement workflow, migration, database reset, or channel-send behavior was changed.

## Files Inspected

- Required project instructions and Phase 35A report
- Archived Lead Automation, Conversation Workspace, communication-events, and Content Quality reports
- `frontend/src/components/ui/Overlays.tsx`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/components/messages/ReplyCaptureDrawer.tsx`
- `frontend/src/components/messages/CommunicationTimeline.tsx`
- `frontend/src/components/messages/ConversationContextRail.tsx`
- `frontend/src/components/messages/ConversationQueueRail.tsx`
- `frontend/src/api/conversations.api.ts`
- `frontend/src/api/client.ts`
- `frontend/src/types/conversation.ts`
- `frontend/src/styles/lead-profile.css`
- `backend/src/routes/communication.routes.ts`
- `backend/src/schemas/communication.schemas.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/db/communicationEventsMigration.ts`
- `backend/src/leads.ts`

## Files Changed

- `frontend/src/components/ui/Overlays.tsx`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/styles/lead-profile.css`
- `docs/quality/35b_modal_focus_reply_persistence_hotfix_report.md`

Pre-existing uncommitted Phase 35A files were preserved and not altered for Phase 35B.

## Root Cause — Focus Bug

`GlassModal` and `SideDrawer` use a shared `useOverlay` hook. Its focus/keyboard effect depended on both `open` and `onClose`.

Call sites commonly pass inline closures such as `onClose={() => setOpen(false)}`. Every controlled input update re-rendered the parent and created a new function identity. That caused the overlay effect to clean up and run again, restoring focus and then focusing the close button on the next animation frame.

The lead picker input itself was stable and was not remounted.

### Fix

- Store the latest `onClose` callback in a ref.
- Run focus initialization and teardown only when `open` changes.
- Keep Escape behavior calling the latest callback.
- Preserve the close button as a normal keyboard-tab and click target.
- Preserve focus restoration when the overlay actually closes.

Typing changes only local search state. It does not call an API or AI provider.

## Root Cause — Reply Persistence / Visibility Bug

Backend persistence was already valid:

- `POST /leads/:id/replies` validates the payload.
- `captureLeadReply` creates a durable `lead_reply` communication event linked to the lead/company.
- It records channel, body, inbound direction, received status, created timestamp, and response-required state.
- It updates the legacy lead lifecycle to `replied`.

Two frontend visibility gaps caused the reported behavior:

1. The generic post-action reload retained the previously active queue whenever any other lead remained in that queue. After a captured reply moved the selected lead to `needs_response`, the queue rail could continue showing the old queue, making the updated lead appear to disappear.
2. Lead Profile did not load or render communication events at all, despite the timeline endpoint already existing.

### Fix

- Reply save now performs a dedicated refresh of both the conversation list and selected lead detail.
- It keeps the saved lead selected and switches the active queue to the refreshed summary state (`needs_response`).
- The drawer closes only after persistence and refresh succeed.
- Errors remain readable strings through the existing safe API error path.
- Lead Profile now loads the existing communication timeline alongside its other read-only data and renders the shared curated `CommunicationTimeline`.

No suggested response endpoint is called by reply capture.

## Persistence Verification

A bounded API-level verification created one synthetic manual reply through the public route and checked the resulting state without printing lead identity or reply text.

Result:

- Durable `lead_reply` event found: PASS
- Lead linkage: PASS
- Channel stored: `manual`
- Timestamp present: PASS
- Conversation state: `needs_response`
- Event returned by the same timeline endpoint used by Conversations and Lead Profile: PASS
- Automatic `response_draft` created: NO

The verification event remains in the local-first CRM timeline because destructive cleanup of SQLite data is prohibited.

## Command Results

| Command | Result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |
| `npm run check --workspace backend` during iteration | PASS |
| `git diff --check` | PASS |

Frontend production builds transformed 1,694 modules.

## Manual / Browser Verification

Browser automation was attempted through the required browser tooling.

- The in-app browser reported no registered browser instance.
- Chrome was running, but the Codex Chrome Extension was not installed in the selected Chrome profile, so Chrome control was unavailable.
- No unsupported AppleScript, shell-driven browser, or standalone automation workaround was used.

Therefore, the ten requested click-through steps could not be honestly marked complete in this run. They remain:

1. Open Lead Automation and the existing-lead picker.
2. Type at least five characters and confirm focus remains in the search input.
3. Confirm results update, Tab reaches Close, and Escape closes the modal.
4. Open Conversations and select a lead.
5. Capture and save a reply.
6. Confirm the lead moves to Needs Response and the reply appears immediately.
7. Open Full Lead Profile.
8. Confirm the same reply appears under Communication History.
9. Confirm no suggested response exists unless Generate is explicitly clicked.

Source inspection, TypeScript compilation, production build, and API persistence verification cover the underlying behavior, but do not replace the outstanding visual click-through.

## Safety Verification

- No AI provider routing file was changed in Phase 35B.
- No AI call runs on lead-picker typing.
- Reply capture performs no AI generation.
- Suggested response generation remains an explicit button/action with `confirm: true`.
- LinkedIn and WhatsApp remain copy/manual-send only.
- No Gmail, Calendar, Meet, Docs, Slides, or Drive mutation was added.
- No raw JSON renderer or `[object Object]` error path was added.
- API errors are converted to readable messages.
- `WebAdress` was not renamed or modified.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- `.env.local` was not inspected or modified.
- No migration was needed.
- SQLite was not reset, deleted, or destructively migrated.

## Known Risks

- Full focus behavior still needs browser click-through confirmation once a supported browser connection is available.
- Lead Profile timeline currently shows all events using the established compact timeline component; very long histories may later need pagination.
- The synthetic verification reply is durable by design and remains visible in the selected lead’s history.

## Deferred Items

- Full engagement lifecycle expansion.
- Automatic reply generation or sending.
- Timeline pagination/filtering.
- Broader modal focus-trap enhancements beyond this focus-stealing defect.
- Browser re-verification after installing/enabling the Codex Chrome Extension or restoring the in-app browser.
