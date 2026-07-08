# Phase 12B - All Leads Company Match Truth Report

## Previous Issue

All Leads previously treated `company_match_status = unknown` as equivalent to a missing or pending company match. This placed 33 leads in the primary `Needs Company Match` queue even though most already had a valid `primary_company_id` and a readable company record.

The underlying dataset contains 59 leads. Before this correction:

- 57 leads had a primary company link.
- 56 linked leads carried the legacy `unknown` match status.
- 1 linked lead carried `matched` status.
- 2 leads had no primary company and no company name.
- 0 unresolved company match candidates currently exist.

## Company Truth Logic

The additive `GET /api/leads-operational-context` response now includes:

- `companyTruthStatus`
- `companyTruthReason`

Truth is computed read-only from the lead, linked company record, match status, and unresolved match candidates:

| Truth state | Rule |
|---|---|
| `missing` | No readable primary company, no reliable company name, and no accepted candidate |
| `pending_match` | Pending/review/medium status, unresolved candidate, or an unlinked but available company name/match |
| `linked_unverified` | A readable primary company exists, but the link has legacy/unknown/unconfirmed status and no competing unresolved candidate |
| `confirmed` | A readable primary company exists and the match status is accepted, confirmed, high-confidence, matched, or created through the accepted new-company workflow |

Pending candidate truth takes precedence over an existing link so competing unresolved candidates remain visible for review.

## Queue Priority Correction

Only `missing` and `pending_match` qualify for `Needs Company Match`.

`linked_unverified` no longer overrides message, follow-up, reply, or message-quality work. It is carried as a visible intelligence gap and can place a lead in `Needs Intelligence` only when no more urgent operational action exists.

The required priority order itself was not changed.

## Counts Before And After

### Company truth population

| Company truth | Count |
|---|---:|
| Missing | 2 |
| Pending match | 0 |
| Linked - needs verification | 56 |
| Confirmed | 1 |
| Total | 59 |

### Primary queue counts

| Queue | Before | After |
|---|---:|---:|
| Replied / Meeting Potential | 2 | 2 |
| Follow-up Due | 23 | 23 |
| Needs Company Match | 33 | 0 |
| Needs Message | 1 | 18 |
| Needs Improvement | 0 | 15 |
| Awaiting Reply | 0 | 1 |

The two truly missing-company leads are currently follow-up due, which is a higher-priority queue. They therefore remain visible in `Follow-up Due` with `Company missing` truth rather than being duplicated in the primary queue. Filtering `Missing Company` exposes both.

## Filters Updated

Company filters now include:

- Has Company
- Missing Company
- Pending Match
- Linked - Needs Verification
- Confirmed Company

Filtering uses `companyTruthStatus`; it no longer compares directly against legacy `company_match_status`.

## Chips Updated

Company chips now show:

- `Company confirmed`
- `Company linked · unverified`
- `Company pending match`
- `Company missing`

The linked-unverified state uses the existing muted cyan intelligence treatment. Pending remains neutral/subtle, and missing uses the existing restrained warning treatment. The company chip was moved ahead of lower-priority intelligence chips so it remains visible in compact Work Queue rows.

The chip title contains the short deterministic truth reason supplied by the backend adapter.

## Files Changed

- `backend/src/routes/leads.routes.ts`
- `frontend/src/types/lead.ts`
- `frontend/src/components/leads/lead-operations.ts`
- `frontend/src/components/leads/LeadFilters.tsx`
- `frontend/src/components/leads/LeadIntelligenceChips.tsx`

## Backend Adapter

The operational context endpoint was extended with a read-only SQL CTE. No schema, migration, lead record, company link, candidate, or legacy status was modified.

This keeps company truth centralized and prevents each frontend surface from independently interpreting legacy status values.

## Manual Verification

- PASS: All 59 leads load in the in-app browser.
- PASS: Needs Company Match primary count changed from 33 to 0 for the current dataset.
- PASS: Needs Message changed from 1 to 18 after legacy linked companies stopped blocking the message queue.
- PASS: Needs Improvement and Awaiting Reply became operationally visible again.
- PASS: all five company filter options render.
- PASS: database truth count is 2 missing, 0 pending, 56 linked-unverified, and 1 confirmed.
- PASS: linked legacy companies are not treated as missing.
- PASS: missing-company leads remain visible through their truth chip and filter.
- PASS: existing Lead Profile and Company Profile navigation callbacks remain unchanged.
- PASS: no raw JSON, automatic generation, or automatic send behavior was added.

## Command Results

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |

The production build transformed 1,630 frontend modules successfully. Backend TypeScript compilation also passed.

## Compatibility And Safety

- No SQLite data was deleted, reset, or rewritten.
- No destructive migration was added.
- No Google integration code was changed.
- Google Sheets compatibility was unchanged.
- `WebAdress` compatibility was unchanged.
- No P3, B3, InoFit, message, or audit content is generated on page load.
- No message is sent automatically.

## Known Risks

- Legacy linked companies remain explicitly unverified until an accepted match workflow confirms them; this is intentional truth, not an automatic upgrade.
- New status spellings outside the recognized pending/confirmed sets fall back to linked-unverified when a readable linked company exists.
- The current dataset has no pending candidates, so pending UI logic was validated by code paths and type/build checks rather than a live pending record.
- Primary queue counts follow operational priority. A missing-company lead with an overdue follow-up appears in Follow-up Due, while the company filter still reveals its company gap.

## Deliberately Deferred

- Lead Automation Studio
- bulk company verification
- destructive or automatic normalization of legacy `company_match_status`
- Google/Sheets changes
- automatic company matching or candidate acceptance
- automatic intelligence or outreach generation
