# Phase 14B — Content Quality Gate Foundation Report

## Scope

Phase 14B adds a reusable, stored content-quality layer and integrates it lightly into the existing Conversation & Outreach Workspace. It does not redesign any existing page and does not implement Phase 15 or Phase 16 workflows.

The quality lifecycle is now:

`Generate Draft -> Deterministic Check -> Passed / Warning / Blocked / Not Checked -> Human Review -> Save / Approve Warning / Copy / Confirmed Send / Handoff`

## Why This Phase Was Added

Phase 14 made generated outreach operational. Before meetings, proposals, presentations, and exports expand the amount of generated content, the system needs one shared safety and quality contract. Adding it now prevents each later phase from inventing incompatible validation rules or silently treating generated content as approved.

## Files Changed

Backend additions:

- `backend/src/db/contentQualityChecksMigration.ts`
- `backend/src/db/repositories/contentQualityChecks.repo.ts`
- `backend/src/schemas/contentQuality.schemas.ts`
- `backend/src/services/contentQualityDeterministic.service.ts`
- `backend/src/services/contentQualityAiReview.service.ts`
- `backend/src/services/contentQuality.service.ts`
- `backend/src/routes/contentQuality.routes.ts`

Backend updates:

- `backend/src/db.ts`
- `backend/src/app.ts`
- `backend/src/services/ai/core.ts`
- `backend/src/services/ai/aiClient.ts`
- `backend/src/services/communicationTimeline.service.ts`
- `backend/src/db/repositories/communicationEvents.repo.ts`
- `backend/src/schemas/communication.schemas.ts`

Frontend additions:

- `frontend/src/components/quality/ContentQualityBadge.tsx`
- `frontend/src/components/quality/ContentQualityPanel.tsx`
- `frontend/src/components/quality/ContentQualityDrawer.tsx`
- `frontend/src/components/quality/index.ts`
- `frontend/src/api/contentQuality.api.ts`
- `frontend/src/types/contentQuality.ts`
- `frontend/src/styles/content-quality.css`

Frontend updates:

- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/components/messages/ConversationReviewPanel.tsx`
- `frontend/src/components/messages/CommunicationTimeline.tsx`
- `frontend/src/types/conversation.ts`
- `frontend/src/styles/conversation-workspace.css`
- `frontend/src/styles/index.css`

`legacy-pages.tsx`, Google integration code, Google Sheets mapping, and `WebAdress` compatibility were not changed.

## Components Created

### ContentQualityBadge

Compact status presentation for Passed, Warning, Blocked, and Not Checked, with an optional score.

### ContentQualityPanel

Displays score, issue and warning counts, confidence, reviewer type, checked time, blocked reasons, issues, warnings, suggestions, and curated AI assessments. It never renders raw metadata JSON.

### ContentQualityDrawer

Provides explicit actions:

- Run Quality Check
- Run AI Review
- Copy Quality Summary
- Approve with Warning

The drawer states clearly that review never rewrites or sends content.

## Data Model and Migration

Migration ID:

`2026-06-30-content-quality-checks-v1`

The additive `content_quality_checks` table stores:

- content and entity scope
- related content ID
- SHA-256 content hash
- status and score
- issue, warning, suggestion, and blocked-reason arrays
- confidence and checked-by truth
- checked time
- extensible metadata JSON

Indexes support entity history, related-content lookup, status reporting, and content-hash lookup. Running migration twice produces one migration record. No existing table or record is deleted or reset.

## Supported Content Types

The shared model supports:

- P3 and B3 profiles
- lead and company InoFit
- outreach, suggested reply, and follow-up
- captured reply summary
- meeting brief and meeting summary
- proposal and presentation deck
- sales artifact and generic note

Phase 14B deeply integrates outreach, suggested reply, follow-up, and handoff notes. Other types are prepared for later phases without full UI retrofit or bulk checks.

## Deterministic Validation Rules

General blocking checks:

- empty content
- raw JSON payloads
- `[object Object]`
- unresolved placeholders
- auto-send flag
- unsupported pricing
- unsupported email or phone
- unconfirmed prior-relationship claims
- invented confirmed-meeting claims

General warnings include unsupported absolute claims.

Outreach-family checks:

- natural opener
- supported personalization signal
- clear CTA or next step
- channel word length
- overly short content
- aggressive wording
- unsupported familiarity or company-fact claims
- LinkedIn and WhatsApp copy-only enforcement
- Gmail confirmation-only enforcement

Prepared validators also cover:

- captured reply summary fidelity and uncertain intent
- P3 public-data and hypothesis framing
- B3 company scope, evidence, inference, and staleness
- InoFit rationale, confidence, and unsupported precision
- post-meeting summary evidence and action-item separation
- proposal/deck pricing, metrics, case-study evidence, next action, and brand-asset readiness

## AI Review Behavior

AI review is implemented as an explicit endpoint and button. It requires `confirm: true`, runs deterministic validation first, and returns a mixed result containing risk, tone, personalization, unsupported claims, suggested improvements, and recommended action.

AI review:

- does not run on page load
- does not run on keystrokes
- does not rewrite original content
- does not save a replacement draft
- does not send content
- does not call Google Sheets, Calendar, Gmail, Drive, or Slides

## Conversation Integration

Deterministic quality runs automatically only after an explicit draft generation, edit, replacement, or handoff creation. Loading the workspace only reads stored checks.

Quality is attached to communication events by content hash. If content changes, an older check is not presented as current.

Integrated event types:

- outreach draft
- suggested response draft
- same-channel or alternate-channel follow-up draft
- replacement draft
- meeting/proposal/presentation handoff note

Timeline events show compact stored quality status. The main review surface uses a compact badge and opens the full drawer for details.

## Approval Gating

- Passed content can be saved as reviewed.
- Warning content remains draft until the user explicitly chooses Approve with Warning.
- Warning override records check ID and approval timestamp in event metadata.
- Blocked content cannot be approved, including with override.
- Mark Sent and Gmail send require a reviewed event.
- Backend send-state mutation rechecks stored quality truth by current content hash.
- Gmail is called only after frontend preflight confirms reviewed state.

Quality checks never overwrite the content itself.

## API Routes

- `POST /api/content-quality/check`
- `POST /api/content-quality/ai-review`
- `GET /api/content-quality/entity/:entityType/:entityId`
- `GET /api/content-quality/:id`

All request bodies use Zod validation. AI review rejects requests without explicit confirmation.

## Safety Safeguards

- No automatic AI review
- No bulk quality run on page load
- No auto-send
- No message mutation by quality services
- No Google Sheets push
- No Calendar event creation
- No Google file creation
- No meeting creation
- No proposal or presentation generation
- No destructive migration
- No legacy schema rename

## Verification

### Deterministic examples

- supported personalized outreach with CTA: Passed, 100
- empty text: Blocked
- raw JSON: Blocked
- `[object Object]`: Blocked
- unsupported price: Blocked
- no CTA: Warning
- aggressive wording: Warning

### Isolated workflow test

Using a temporary SQLite database:

- Passed draft became `reviewed`.
- Warning draft could not become reviewed without confirmation.
- Approve with Warning changed it to reviewed and stored override metadata.
- Blocked draft could not become reviewed even with override.
- No meeting was created.
- No outreach-send event was created.
- Seven quality history records were stored across explicit checks.

### Existing database sanity check

- Quality migration rows after two migration calls: 1
- Existing leads: 59
- Existing communication events: 49
- Conversation rows loaded: 59
- Quality checks before workspace data load: 0
- Quality checks after workspace data load: 0
- AI schema requires explicit confirm: true

This confirms that opening the workspace does not trigger deterministic or AI review.

### Visual verification

The frontend production build passed. Automated in-app browser screenshot verification could not be completed because the browser control connection did not remain available after the local server restarted. No alternative browser-control path was used. This is the remaining manual visual QA item.

## Command Results

- `npm run lint:structure` — PASS
- `npm run typecheck` — PASS
- `npm run check` — PASS
- `npm run build` — PASS

## Future Integration Points

Phase 15 can use the same service and components for meeting briefs, meeting summaries, and post-meeting follow-ups.

Phase 16 can use the same model for proposals, presentation decks, sales artifacts, and export readiness.

Phase 19 can query failed or weak quality records by status and content hash for audit and reprocessing recommendations.

## Known Risks

- Deterministic claim verification is conservative and cannot prove every company fact without structured evidence references.
- Contact validation allows the known InoFamily sender address/phone while requiring lead contact details to exist in source facts.
- AI review depends on the configured Vertex/Gemini session and quota; deterministic quality remains available if AI is unavailable.
- Existing historical content is intentionally Not Checked until a user explicitly reviews it or regenerates/edits it.
- Automated visual screenshot QA remains outstanding for this run.

## Deliberately Deferred

- Bulk quality checks or automatic historical retrofit
- Automatic content rewriting
- Meeting brief/summary workflow UI
- Proposal or deck generation
- Google Slides/PDF export validation workflow
- Brand asset collection
- Phase 19 audit/reprocessing integration UI

These are prepared by the shared model but are not implemented in Phase 14B.
