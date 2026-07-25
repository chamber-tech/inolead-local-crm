# Phase 50C — Lead Automation Multi-PDF Batch Intake

Date: 2026-07-20
Status: Complete

## Scope

Lead Automation PDF mode now supports review-first batches of up to 20 PDFs. File selection remains local to the page, upload is explicit, and sequential intelligence processing only begins after a separate confirmed action. Every item has an independent status and can fail, retry, skip, review, or apply without stopping the rest of the batch.

## Implementation summary

- Added multi-select PDF intake with filename, size, readiness state, duplicate filename warning, and removal before upload/start.
- Enforced PDF-only, 20-file, and 20 MB-per-file limits in both the UI and upload middleware.
- Reused `automation_runs` with `run_type='pdf_batch'`; no schema or destructive data migration was introduced.
- Added explicit batch create, status, start, retry, skip, remove, and confirmed apply endpoints.
- Processes items sequentially with isolated errors. A corrupted item does not stop later items.
- Persists batch state for refresh/restart recovery. A server-interrupted running item is made resumable through an explicit Resume action; no processing is resumed by page load.
- Uses existing deterministic PDF identity parsing, duplicate service, company-aware research pipeline, and CRM lead create/update services.
- If optional AI research is unavailable after a valid identity extraction, the item remains reviewable with a clear warning instead of losing the extracted lead.
- Duplicate review supports an explicit choice between updating a matched lead and creating a separate lead.
- Duplicate filenames are collapsed during explicit upload: the first file is retained and later same-name runtime copies are deleted.
- Before any AI work, extracted identity is compared against existing CRM leads and earlier PDFs in the same batch using LinkedIn URL, email, and normalized name + company. A match is marked `skipped`, its runtime PDF is deleted, and the UI links to the existing lead when applicable.
- Existing-lead apply preserves non-batch fields and does not blank existing communication data when an extracted field is empty.
- CRM creation/update requires an editable review modal, a resolution choice, and an explicit confirmation checkbox. Uploading or processing never creates a lead.
- API responses exclude server paths and full PDF source text. User-facing errors are bounded and sanitized.
- Uploaded runtime files are removed after successful extraction, skip, apply, or pre-start removal. Failed files are retained only so Retry remains possible.

## Endpoints

- `POST /api/automation/pdf-batch`
- `GET /api/automation/pdf-batch/:id`
- `DELETE /api/automation/pdf-batch/:id/items/:itemId`
- `POST /api/automation/pdf-batch/:id/start`
- `POST /api/automation/pdf-batch/:id/items/:itemId/retry`
- `POST /api/automation/pdf-batch/:id/items/:itemId/skip`
- `POST /api/automation/pdf-batch/:id/items/:itemId/apply`

## Files changed

- `backend/src/db/repositories/automationRuns.repo.ts`
- `backend/src/routes/automation.routes.ts`
- `backend/src/services/pdf.service.ts`
- `backend/src/services/pdfBatchIntake.service.ts` (new)
- `frontend/src/api/automation.api.ts`
- `frontend/src/components/automation/PdfUploadCard.tsx`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/styles/lead-automation.css`
- `frontend/src/types/automation.ts`
- `docs/quality/50c_lead_automation_multi_pdf_batch_intake_report.md` (new)

## Required command results

Final command suite:

- `npm run lint:structure` — PASS
- `npm run typecheck` — PASS
- `npm run check` — PASS
- `npm run build` — PASS
- Frontend production build transformed 1700 modules.

## Manual/API verification

- Multi-file chooser accepted two PDFs and showed both before any network processing.
- Selection explicitly displayed “No processing has started.”
- A selected PDF was removed before upload/start.
- Upload created a draft batch and exposed a separate `Start batch processing` action.
- A mixed batch produced one reviewable valid identity and one independently failed corrupted PDF.
- Retry moved a failed item back through processing; Skip moved the corrupted item to `skipped` without affecting the valid item.
- Review modal displayed editable name, company, role, email, phone, location, and LinkedIn fields.
- Apply remained disabled until explicit review confirmation.
- A direct apply request with `confirm: false` returned HTTP 400 and did not mutate CRM data.
- A known existing-lead PDF produced one duplicate match by the existing duplicate service.
- Duplicate filename selection displayed a warning for both conflicting entries.
- Server verification confirmed that two same-name uploads produced one queued item and one immediately deleted duplicate runtime file.
- A known existing-lead PDF was identified before AI, marked skipped/completed, removed from runtime storage, and returned the matched lead name without a server path or research payload.
- Two differently named PDFs containing the same identity retained the first reviewable item and marked the second `skipped` with `duplicateRemoved: true` and the first filename as its duplicate source.
- Selecting 21 PDFs was rejected with the 20-file limit and left Upload disabled.
- Batch responses were checked to contain neither runtime file paths nor `sourcePdfText`.
- No automatic lead creation/update, message send, Google mutation, or AI call occurred on selection/page load.
- No browser console errors or warnings were observed.
- No raw `[object Object]` appeared.
- Responsive checks at 1440×900, 1280×800, and 1024×768 reported no horizontal overflow. The in-app browser's scaled CSS viewport reports larger internal pixel values, but scroll width matched client width at every target.

## Safety verification

- No SQLite reset, delete, or migration.
- No `.env.local` inspection or secret output.
- `WebAdress` unchanged.
- No AI on page load or file selection.
- No auto-send and no Google mutation.
- CRM apply is item-specific, reviewable, editable, and confirmation-gated.
- Full PDF text and internal upload paths are not returned to the frontend.
- No runtime/generated files were added to source.

## Risks and deferred work

- During QA, the configured AI research provider was unavailable for the sample valid PDF. Deterministic identity extraction completed and the UI correctly surfaced a review warning; P3 can be generated later through the existing explicit Lead Automation action.
- A fully confirmed Apply was intentionally not executed against the user's live local CRM during QA. The confirmation guard, editable review state, duplicate resolution, and rejected unconfirmed request were verified without creating or overwriting user records.
- Abandoning a draft batch without removing its files can leave those draft uploads in the ignored runtime upload directory. Normal remove, success, skip, and apply paths clean their corresponding runtime files.

## Deferred work

- Optional future work: add an explicit “Discard batch” endpoint to clean every remaining upload for an abandoned draft in one confirmed action.
