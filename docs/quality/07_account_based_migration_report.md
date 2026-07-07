# Phase 4 - Account-Based Intelligence Migration Report

Date: 2026-06-27

## Scope

This phase changes the persistence model only. It does not redesign the UI, change Google integrations, change Google Sheet columns, or rename `WebAdress`.

## Migration Added

Idempotent migration: `2026-06-27-account-based-intelligence-v1`

Implementation: `backend/src/db/accountBasedMigration.ts`

The migration runs inside a SQLite transaction and records completion in `schema_migrations`. Re-running `migrate()` does not duplicate companies, roles, B3 profiles, InoFit offers, or evidence.

## Tables Created

1. `companies`
2. `lead_company_roles`
3. `b3_profiles`
4. scoped `inofit_offers`
5. `opportunities`
6. `opportunity_leads`
7. `source_evidence`
8. `company_match_candidates`
9. `automation_runs`
10. `decision_briefs`

The previous lead-keyed InoFit table is preserved as `inofit_offers_legacy`. The old `b3_analysis` and `p3_analysis` tables remain untouched.

## Field Added

`leads.primary_company_id` was added as a nullable foreign key to `companies(id)` with `ON DELETE SET NULL`.

## Existing Data Migration

- Company names are whitespace-normalized and canonical matching keys are generated with Unicode normalization, lowercase conversion, punctuation folding, and `&` to `and` normalization.
- Placeholder names such as `unknown`, `not set`, and `not publicly identified` do not create companies.
- Existing safe lead company names create or reuse one company per normalized name.
- Leads are linked through both `primary_company_id` and `lead_company_roles`.
- Existing role titles are copied to `lead_company_roles` with source `legacy_lead_company`.
- Existing lead InoFit rows are copied to the scoped table as `lead_entry`; the complete original table is retained as `inofit_offers_legacy`.
- Existing B3 is copied to `b3_profiles` only when all available B3 content for a company is identical and therefore safe to promote. Conflicting lead-level B3 records are retained only in `b3_analysis` for later review.
- Existing PDF evidence is copied to `source_evidence` when a `lead_pdf_sources` row exists.

## Runtime Compatibility

- P3 remains lead-level in `p3_analysis`.
- Lead profile reads prefer company-level `b3_profiles`, then fall back to legacy `b3_analysis`.
- Lead profile reads use the scoped `lead_entry` InoFit record.
- Current lead create/update, Google Sheet pull, B3 generation, and InoFit generation dual-write compatibility data where required.
- B3 generation writes company-level B3 when the lead has a primary company.
- The old lead-level B3 table is still written for rollback compatibility.
- InoFit repositories support `company`, `lead_entry`, and `opportunity` scopes.
- Company repositories support organizations that have no lead.
- Opportunity repositories support multiple leads per opportunity.
- Read-only company APIs were added at `GET /api/companies` and `GET /api/companies/:id`; independent company creation is available at `POST /api/companies`.
- Google service code and all Sheet mappings are unchanged. `WebAdress` remains unchanged.

## Migration Result On Existing Local Data

| Item | Count |
|---|---:|
| Existing leads preserved | 59 |
| Companies created | 38 |
| Leads safely linked | 57 |
| Lead-company roles | 57 |
| Safe company B3 profiles promoted | 8 |
| Legacy B3 rows preserved | 64 |
| Scoped lead-entry InoFit rows | 59 |
| Legacy InoFit rows preserved | 64 |

Multiple leads now share the same company account, including ahlibank, National Bank of Oman, Sohar International, Omantel, and Bank Nizwa.

## Validation

- Migration was run twice against a database copy: one migration record was produced and row counts remained stable.
- SQLite `integrity_check`: `ok`.
- Existing lead list and full lead profile reads returned all 59 leads and retained P3, B3, InoFit, and primary-company fields.
- New account tables did not introduce foreign-key violations.

## Existing Data Risk

The source database already contained five orphan lead IDs in old `p3_analysis`, `b3_analysis`, and legacy InoFit data. They predate this migration. They were deliberately preserved instead of being deleted because this phase requires non-destructive migration. New scoped records were copied only through valid lead joins, so the orphan rows were not propagated into new account tables.

Two legacy InoFit rows belong to leads without a safe company match. They are preserved as `lead_entry` with a nullable company reference until Phase 5 company matching resolves them.

## Commands And Results

| Command | Result |
|---|---|
| `npm run lint:structure` | Pass |
| `npm run typecheck` | Pass |
| `npm run check` | Pass |
| `npm run build` | Pass |
| migration twice on copied SQLite database | Pass; idempotent |
| SQLite integrity check | Pass |
| legacy lead-profile compatibility read | Pass |

## Deliberately Deferred

- Company matching confidence workflow and manual confirmation UI
- Company alias/domain enrichment
- Resolving ambiguous or conflicting legacy B3 records
- Generating Company InoFit content for all companies
- Creating opportunities from inferred automation output
- Opportunity InoFit generation workflow
- Decision brief generation
- Account-based UI, Company pages, and visual redesign
- Cleanup of pre-existing orphan legacy rows
