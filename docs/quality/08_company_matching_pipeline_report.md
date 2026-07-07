# Phase 5 - Company Matching and Account Automation Pipeline Report

Date: 2026-06-27

## Scope

Phase 5 makes PDF research, lead creation, and automation account-aware. No UI redesign was performed. Google OAuth, Sheets, Calendar, Gmail, and the `WebAdress` mapping were not changed.

## Services Added

- `CompanyMatchingService`: deterministic company scoring and decision engine.
- `accountAutomation.service`: full PDF-to-account orchestration and stage summaries.
- `contactDiscovery.service`: company opportunity map, contact discovery plan, and next-best-action briefs.
- Repositories for company match candidates, automation runs, source evidence, and decision briefs.
- Phase 5 migration adds `companies.aliases_json` and `leads.company_match_status` safely and idempotently.

## Company Matching Logic

Signals:

- exact normalized company name
- aliases
- acronym/abbreviation
- website or non-public email domain
- exact LinkedIn company URL
- country
- city
- industry
- explicit manual company selection

Normalization uses Unicode NFKC, lowercase conversion, punctuation folding, whitespace normalization, and `&` to `and` conversion. Common public mailbox domains do not count as company evidence.

### Confidence Thresholds

| Score | Decision |
|---:|---|
| 80-100 | High confidence: safely auto-link existing company |
| 55-79 | Medium confidence: create pending confirmation candidate |
| below 55 with reliable new identity | Create a new company; do not merge |
| insufficient identity | Keep lead unassigned |

Examples from tests:

- Exact `National Bank of Oman`: score 90, auto-link.
- `NBO` without a confirmed alias/domain: score 60, pending confirmation.
- Empty/unclear company: unassigned and no company B3.

## Candidate Lifecycle APIs

- `POST /api/companies/match`
- `GET /api/company-match-candidates`
- `POST /api/company-match-candidates/:id/accept`
- `POST /api/company-match-candidates/:id/reject`
- `POST /api/company-match-candidates/:id/ignore`

Accept links the lead to the selected company. Reject and ignore preserve all lead data. Reject can create a separate new company only when explicitly requested.

## Company APIs Completed

- `GET /api/companies`
- `GET /api/companies/:id`
- `POST /api/companies`
- `PATCH /api/companies/:id`
- `GET /api/companies/:id/leads`
- `GET /api/companies/:id/opportunities`
- `POST /api/companies/:id/generate-b3`
- `POST /api/companies/:id/generate-inofit`

Company B3 and Company InoFit generation reuse active records by default. Regeneration requires `force: true`. Company InoFit also creates or updates company opportunity-map, contact-discovery, and next-best-action decision briefs.

## Account-Aware Automation Pipeline

New complete endpoint:

`POST /api/automation/run-from-pdf`

The existing staged endpoints remain compatible and now return additional `companyMatch`, `automationStage`, and run metadata.

Pipeline stages:

1. extract PDF text
2. extract lead identity
3. extract company identity
4. normalize and match company
5. create/reuse company or create confirmation candidate
6. create/update lead and role link
7. generate lead-level P3
8. generate or reuse company B3
9. generate or reuse Company InoFit
10. generate Lead Entry InoFit
11. create/reuse qualified opportunity and Opportunity InoFit when score is sufficient
12. generate outreach using company context
13. save separated source evidence
14. save automation run summary and next best action

Every stage reports `generated`, `reused`, `skipped`, `failed`, or `pending_confirmation`, with reason, warnings, and created/reused IDs.

## Generation And Reuse Rules

- Existing company: company profile, active B3, and active Company InoFit are reused.
- New company: company, role, B3, and Company InoFit can be generated.
- Medium match: candidate is stored; company B3 and Company InoFit are paused.
- Unassigned lead: P3 and limited Lead Entry InoFit may continue; company B3 and Company InoFit are skipped with an explicit warning.
- Company-only APIs do not generate P3 or personal outreach.
- Opportunity records are created only when a company exists and the recommended opportunity score is at least 70.

## Source Evidence

`source_evidence` now stores separate records for:

- extracted PDF text
- lead identity
- company identity
- company match signals and explanation
- P3 evidence
- B3 evidence
- Company/Lead Entry/Opportunity InoFit evidence
- outreach generation context

Methodology and evidence limitations are not inserted into user-facing message or Avoid content.

## Automation Runs

- Full pipeline runs are persisted from start through completion/failure.
- The existing multi-step wizard now starts a run during PDF research, appends B3/InoFit/outreach stages, and completes the run when the lead is saved.
- Generated, reused, skipped, pending, failed, warnings, entity IDs, and next action are retained.

## Copied-Database Test Cases

| Test | Result |
|---|---|
| Phase 5 migration run repeatedly | Pass; one migration record |
| Existing 59 leads readable | Pass |
| Existing lead P3/B3/InoFit fields readable | Pass |
| Exact company match auto-links | Pass; score 90 |
| Medium `NBO` match creates candidate | Pass; score 60 |
| Candidate acceptance links lead | Pass |
| Existing-company lead does not duplicate B3 | Pass; count remained 1 |
| New-company lead creates one company B3 | Pass |
| Unclear company remains null and creates no company B3 | Pass |
| Company InoFit scope persists | Pass |
| Opportunity InoFit scope persists | Pass |
| Source evidence remains separate | Pass |
| Automation run completes with stages | Pass |

The database copy grew from 59 to 63 leads only because four isolated verification leads were intentionally created in the copy. The live database retained its 59 leads.

## Commands

| Command | Result |
|---|---|
| `npm run lint:structure` | Pass |
| `npm run typecheck` | Pass |
| `npm run check` | Pass |
| `npm run build` | Pass |

## Known Risks

- Live Vertex/Gemini generation was not invoked during automated verification to avoid quota cost and external authentication side effects. Deterministic matching, persistence, reuse, and skip branches were tested locally.
- Existing company records have limited domains, aliases, countries, cities, and industries, so many abbreviation-only matches correctly remain medium confidence until enriched or confirmed.
- Two Phase 4 leads remain without a safely identified company.
- Pre-existing orphan rows in legacy analysis tables remain preserved and were not propagated into new account tables.

## Deliberately Deferred

- Full visual UI for candidate confirmation and company profiles
- Automatic external company enrichment or web crawling
- User-approved B3 enrichment when new evidence conflicts with an active company B3
- Bulk review UI for ambiguous company matches
- Full dashboard/Companies/Automation visual redesign
- Cleanup of pre-existing legacy orphan rows
