# Phase 16 Report — Proposal, Presentation & Export Studio

Date: 2026-06-30

## Scope

Implemented Phase 16 only: a local-first Sales Artifact Studio for proposals, presentation decks, briefs, Markdown export, external artifact links, and brand metadata.

This phase did not redesign Dashboard, All Leads, Lead Profile, Company Profile, Lead Automation, Conversation Workspace, Meetings, Settings, Sync Logs, or Google integrations.

## Files Changed

- `backend/src/db.ts`
- `backend/src/app.ts`
- `backend/src/db/salesArtifactsMigration.ts`
- `backend/src/db/repositories/brandAssets.repo.ts`
- `backend/src/db/repositories/salesArtifacts.repo.ts`
- `backend/src/schemas/communication.schemas.ts`
- `backend/src/schemas/salesArtifact.schemas.ts`
- `backend/src/services/salesArtifacts.service.ts`
- `backend/src/routes/salesArtifacts.routes.ts`
- `frontend/src/api/proposals.api.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/components/messages/CommunicationTimeline.tsx`
- `frontend/src/pages/ProposalStudioPage.tsx`
- `frontend/src/styles/index.css`
- `frontend/src/styles/proposal-studio.css`
- `frontend/src/types/proposal.ts`
- `docs/quality/19_proposal_presentation_export_studio_report.md`

## Additive Database Migration

Migration added:

- `2026-06-30-sales-artifacts-v1`

Tables created:

- `brand_assets`
- `sales_artifacts`
- `artifact_versions`
- `artifact_exports`

Indexes added:

- `idx_sales_artifacts_status`
- `idx_sales_artifacts_lead`
- `idx_sales_artifacts_company`
- `idx_sales_artifacts_meeting`
- `idx_sales_artifacts_source_event`
- `idx_brand_assets_scope`
- `idx_artifact_versions_artifact`
- `idx_artifact_exports_artifact`

No existing tables were dropped, truncated, reset, or destructively migrated.

## Backend Behavior

Added proposal studio APIs:

- `GET /api/sales-artifacts`
- `GET /api/proposal-studio`
- `GET /api/sales-artifacts/:id`
- `GET /api/sales-artifacts/:kind/:id`
- `POST /api/sales-artifacts`
- `PUT /api/sales-artifacts/:id`
- `POST /api/sales-artifacts/:id/generate-outline`
- `POST /api/sales-artifacts/:id/generate-draft`
- `POST /api/sales-artifacts/:id/regenerate-section`
- `POST /api/sales-artifacts/:id/review`
- `POST /api/sales-artifacts/:id/export-markdown`
- `POST /api/sales-artifacts/:id/export-pdf`
- `POST /api/sales-artifacts/:id/create-google-doc`
- `POST /api/sales-artifacts/:id/create-google-slides`
- `POST /api/sales-artifacts/:id/attach-external-link`
- `POST /api/sales-artifacts/:id/mark-sent`
- `POST /api/sales-artifacts/:id/archive`
- `POST /api/brand-assets`
- `PUT /api/brand-assets/:id`

Artifact candidates are derived from safe handoff events and meeting summaries:

- proposal requested
- presentation requested
- proposal opportunity
- presentation needed
- scope required
- executive deck needed
- follow-up proposal requested
- meeting summaries requesting proposal or presentation follow-up

Content is generated only after explicit user action. No AI runs on page load, and no Google file or email/calendar mutation is performed.

## Export and Google Compatibility Decisions

Implemented:

- Markdown export with explicit user action.
- External reviewed link attachment.
- Manual mark sent/shared.
- Artifact archive.
- Version preservation before content edits and generation steps.

Deferred:

- PDF file generation.
- Google Docs creation.
- Google Slides creation.
- Drive upload/storage.
- Real brand logo upload and storage.

The API exposes Google/PDF action endpoints, but they return honest unavailable errors until the integration is implemented. This avoids pretending that Google Docs/Slides/Drive artifact creation exists.

## Frontend Behavior

Added a new navigation item:

- `Proposals`

Added `ProposalStudioPage` with:

- queue rail for proposal/deck/scope/export/follow-up states
- artifact list
- reviewable artifact detail surface
- context rail with account context, source evidence, timeline, and export guardrails
- drawer for artifact request creation
- drawer for brand metadata
- drawer for editable Markdown content
- drawer for export options

The UI avoids raw JSON and `[object Object]` by rendering only safe text summaries, labels, chips, tables, or muted empty states.

## Content Quality Gate

Proposal and deck content is checked through the existing Content Quality Gate using supported content types:

- `proposal`
- `presentation_deck`
- `sales_artifact`

Approval for export is blocked when the quality gate blocks content. Warning state requires explicit override.

## Communication Timeline Compatibility

New future-safe timeline labels were added for:

- `proposal_reviewed`
- `proposal_exported`
- `presentation_outline_created`
- `presentation_reviewed`
- `presentation_exported`
- `artifact_exported`
- `artifact_updated`
- `artifact_archived`

This prevents raw fallback labels in timeline surfaces.

## Commands Run

- `npm run typecheck` — Pass
- `npm run lint:structure` — Pass
- `npm run check` — Pass
- `npm run build` — Pass

Additional lightweight smoke:

- Dev server was started after validation. Frontend reported `http://127.0.0.1:5174/`; backend reported `http://127.0.0.1:4100`.
- API curl to `http://127.0.0.1:4100/api/sales-artifacts` from the sandbox returned `000`. A local unsandboxed retry was not available in this session because the escalation request was rejected by the environment usage limiter. This is documented as an environment smoke-check limitation, not a compile/build failure.

## Known Risks

- Google Docs/Slides/PDF export is intentionally unavailable in this phase.
- Markdown export downloads in the browser and records an export row; it does not write export files to disk.
- Brand assets currently store safe metadata only, not binary logo uploads.
- The deterministic draft generator is intentionally bounded and conservative; richer AI drafting can be added later behind explicit generation controls.
- No exhaustive visual QA screenshots were taken in this phase.

## Deferred to Later Phases

- PDF rendering/export engine.
- Google Drive/Docs/Slides artifact creation with explicit confirmation.
- Logo upload and asset storage.
- Proposal/presentation template gallery.
- Full visual QA in Phase 20 Final QA / Release Candidate.
- AI-assisted artifact generation beyond deterministic local draft scaffolding.

## Acceptance Notes

- Proposals and presentation requests can exist independently as artifact records.
- Artifacts can link to leads, companies, meetings, and source communication events.
- Version history is preserved for edits/generation.
- Markdown export is explicit and review-gated.
- Google and PDF actions do not mutate external systems.
- Existing Google Sheets compatibility and `WebAdress` behavior were not modified.
