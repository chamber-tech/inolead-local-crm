# Phase 51H-B2 — Today Exact-BattleField Read Model, Routing & Action Command Center

**Date:** 2026-08-10
**Status:** PASS
**Branch:** `feat/phase51hb2-today-read-model-routing`
**Starting HEAD:** `65f09d52cf9c228a1dc913ed647a26a21d7d22ed` (`docs: fix B1 quality report whitespace`)
**Required ancestor:** `7514b547bce8e0550757c02ab05c20bd1a365fb5` (`feat: converge shell navigation and global search`) — verified by `git merge-base --is-ancestor` with exit 0.

## Objective and Scope

Phase 51H-B2 replaces the compatibility Dashboard body behind the existing `dashboard` page-state key with the canonical Today / Action Command Center. Today answers “What requires my attention now?” through a dedicated deterministic, bounded, read-only backend presentation and routes every item either to an exact persisted BattleField or to exact Review Center context.

This phase implements Today only. It does not implement Directory, shared Person/Company Context, Intake convergence, Digital Transformation persistence, AI Composer, a migration, or a new routing framework.

## Source and Reports Inspected

Mandatory project documents were read in the prescribed order, including the Master Context, v2 product/workflow/data/UI contracts, Digital Transformation contracts, Product IA v3, Current Status, Quality Index, and reports for 51G-UI, 51G-B, 51H-A, and 51H-B1.

Current source inspection covered:

- Dashboard routes, services, presentation components, action queues, reporting widgets, and B1 page-state/navigation handoff;
- BattleField identity, lifecycle, workspace, History, `communication_events`, Action Requests and execution attempts, Mapping Issues, Meetings and meeting source events;
- `sales_artifacts`, `artifact_versions`, current Artifact states, and `content_quality_checks` authority;
- Review Center projections, exact Mapping selection, operational audit compatibility, and safe navigation state;
- frontend API/type conventions, responsive shell behavior, RTL/LTR direction, existing tests, and package commands.

No `.env`, `.env.local`, secret, credential, token, authoritative SQLite runtime data, upload, or local runtime artifact was inspected.

## Old Dashboard Disposition

The canonical Today body no longer renders Business Pulse, Recorded Revenue, Active Opportunity metrics, Automation Coverage, Opportunity Intelligence Map, Revenue Momentum, Funnel charts, AI Workforce, generic Trust/Evidence panels, or the old AI Decision Workspace. Existing Dashboard source and page-state compatibility remain present; no legacy route was deleted. Analytics candidates remain deferred rather than hidden inside Today.

## Today Typed Contract

`GET /api/today` returns a `TodayPresentation` containing:

- `generatedAt` and explicit `deterministic_read_only` mode;
- `needsAttention`, `upcoming`, and `review` sections;
- section and total counts used as context, not KPI cards;
- per-source availability and safe partial-failure warnings;
- an explicit three-day follow-up, 14-day upcoming, and deferred-stalled policy;
- typed item category, stable ID, title, subject, reason, next action, urgency, due/occurred time, allowlisted source reference, optional BattleField identity, and discriminated destination.

The endpoint is read-only. It creates no `today_items`, task, score, queue, or business-state authority.

## Source-Authority Mapping and Inclusion Rules

| Today category | Existing authority and deterministic rule | Destination |
| --- | --- | --- |
| Reply | stored inbound `communication_events` with `requires_response=1` and non-resolved status | exact BattleField + event |
| Follow-up | latest stored sent/copied/completed outbound event at least three days old with no later stored inbound reply | exact BattleField + event |
| Meeting preparation | stored scheduled Meeting today/tomorrow with BattleField meeting readiness not `ready` | exact BattleField + Meeting |
| Artifact review | existing non-reviewed/non-archived/non-rejected Artifact not currently blocked | exact BattleField + Artifact |
| Blocked content | authoritative current Content Quality/cache state equals `blocked` | exact BattleField + Artifact |
| Failed action | persisted Action Request status equals `failed` | exact BattleField + Action Request |
| Mapping review | open/deferred persisted Mapping Issue | Review Center + exact Mapping Issue |
| Data quality | open persisted intelligence audit finding | Review Center + exact audit reference |
| Upcoming commitment | stored scheduled Meeting after tomorrow and within 14 days | exact BattleField + Meeting |

Content Quality remains non-Boolean: `passed`, `warning`, `blocked`, and `not_checked` continue to retain their existing meaning. Today surfaces the actionable blocked state without creating a replacement status. A meeting time passing never marks a Meeting Held. Stalled BattleFields are deferred because no approved deterministic inactivity threshold exists.

Each source query is bounded to 40 rows and each response section to 60 items. This is suitable for the present product scale; query/index performance must be measured before any speculative index or broader window is introduced.

## Deterministic Ordering and Stable Identity

Items are ordered by explicit urgency (`critical`, `overdue`, `today`, `review`, `upcoming`), then due/occurred timestamp, then stable source-derived item ID. No score, AI rank, randomness, or undocumented weighting is used. Stable IDs use source identity such as `reply:41`, `follow-up:42`, `meeting-prep:8`, `artifact-review:55`, `failed-action:12`, `mapping-review:91`, and `data-quality:7`.

The hero is the first Needs Attention item, otherwise the first Upcoming item, otherwise the first Review item. It is selected entirely from the already ordered response.

## Exact Routing and Focus Behavior

All engagement rows join their current source directly to `battlefields` and then validate readable Lead, Company, and existing Opportunity identity. Destinations carry that exact persisted `battlefieldId`. No first/latest BattleField selection, Lead-only or Company-only inference, Opportunity-name matching, title matching, or fallback guessing was added.

The application carries source-backed event, Meeting, Artifact, or Action Request focus into the existing BattleField Workspace. Exact Timeline events receive visible focus and detail context. Meeting and Artifact references use their existing source-event adapter when present. If an exact source is not in the bounded Timeline page, the exact BattleField still opens and the Context Drawer truthfully reports that direct focus is unavailable; the UI does not pretend it focused guessed content.

Mapping items open Review Center on the Mapping Review area with the exact Mapping Issue selected. Audit/data-quality items preserve the exact audit reference in Review Center and expose the existing Audit compatibility handoff. No synthetic BattleField is fabricated for review-only issues.

## UI Hierarchy and Behavior

Today uses one restrained deterministic next-action hero, asymmetric Needs Attention / Upcoming / Review sections, concise action rows, semantic status labels, source identity, due/freshness context, and one primary navigation action. Counts remain small section context, not equal KPI cards. Loading, retry, calm empty state, and partial-source warnings contain no fake data or raw backend errors. Refresh remains read-only.

Warm Minimal Glass remains restrained: opaque action surfaces dominate, glass is not applied to every card, ink hierarchy remains strong, and semantic action/intelligence/review/danger accents are subtle. No raw JSON, raw Markdown, or unrendered metadata is displayed.

## Responsive, RTL/LTR, Accessibility, and Browser QA

Synthetic, read-only browser fixtures were used; no authoritative database or external integration was touched.

- Desktop/tablet checks passed at 1440×900, 1366×768, 1280×800, and 1024×768 with no horizontal overflow.
- Exact 390×844 mobile checks passed in Persian/RTL and English/LTR. A first RTL mobile run exposed min-content clipping inside the shell; logical minimum-width and wrapping constraints were added, after which the page, hero, and sections stayed within bounds.
- Populated, urgent/many-item, empty, and partial-source states were verified, including long mixed Persian/English identity text, overdue follow-up, inbound reply, meeting preparation, Artifact review, and Mapping review fixtures.
- Exact BattleField 7 opened with Communication Event 41 visibly focused. Mapping Issue 88 opened Mapping Review with exact Communication Event 99 context.
- Semantic headings, status text independent of color, visible focus behavior, native button keyboard activation, reduced-motion support, high-contrast fallback, readable timestamps, and practical mobile button heights of at least 44px were checked.
- Browser warning/error console output was empty. No screenshot or generated runtime file was saved.

## Partial Failure Behavior

Each secondary source is collected independently. A failed category query marks only that source unavailable, emits a safe warning, and never invents a substitute item. The rest of Today remains usable. The synthetic partial-failure state rendered the warning without exposing a backend error.

## Tests and Intermediate Findings

The first focused `npm run test:today` attempt passed all three backend tests and two of three frontend contract tests. The remaining frontend assertion looked for a non-optional-chaining spelling of `data.sections.needsAttention[0]`; runtime source correctly used optional chaining. The assertion was corrected to match the source contract, and the full focused suite then passed 3/3 backend and 3/3 frontend.

The first exact RTL mobile browser acceptance run found a real 516px min-content child inside a 390px shell. The responsive CSS was corrected with logical `min-width: 0`, `minmax(0, 1fr)`, and safe wrapping, then reverified at exact size with no overflow. An initial patch application for that CSS adjustment did not match the current context and made no change; it was reapplied against the inspected current lines.

## Files Created

- `backend/src/services/today.service.ts`
- `backend/src/tests/today.test.ts`
- `frontend/src/api/today.api.ts`
- `frontend/src/pages/TodayPage.tsx`
- `frontend/src/styles/today.css`
- `frontend/src/tests/today.contracts.test.ts`
- `frontend/src/types/today.ts`
- `docs/quality/51hb2_today_exact_battlefield_read_model_routing_report.md`

## Files Changed

- `backend/package.json`
- `backend/src/routes/dashboard.routes.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/components/battlefield/BattleFieldStream.tsx`
- `frontend/src/pages/BattleFieldWorkspacePage.tsx`
- `frontend/src/pages/BattleFieldsPage.tsx`
- `frontend/src/styles/battlefield-workspace.css`
- `package.json`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/INOLEAD_PRODUCT_IA_AND_VISUAL_SYSTEM_V3.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Deliberately Unchanged and Safety Verification

- no migration, schema, index, SQLite data, Stage authority, `opportunities.stage`, Timeline authority, or provider routing changed;
- no AI/provider call, prompt change, auto-generation, auto-retry, external mutation, Gmail/Google send, LinkedIn/WhatsApp action, or auto-send occurred;
- no Lead/Company persistence merge, Directory implementation, Entity Context implementation, Intake refactor, Digital Transformation runtime, or route deletion occurred;
- `frontend/src/pages/legacy-pages.tsx` and `WebAdress` remain unchanged;
- `.env` and `.env.local` were not inspected;
- no authoritative SQLite database was opened or mutated;
- no runtime/generated/local file, screenshot, source archive, commit, or push was created.

AWS Bedrock remains reserved/pending.

## Mandatory Command Results

Fresh final results after implementation and documentation edits:

- `npm run test:today` — PASS; backend 3/3 and frontend 3/3.
- `npm run test:ia-convergence` — PASS; frontend 4/4.
- `npm run test:battlefields` — PASS; 6/6.
- `npm run test:battlefields:legacy-validation` — PASS; 12/12.
- `npm run test:battlefields:commands` — PASS; 6/6.
- `npm run test:battlefields:review` — PASS; backend 3/3 and frontend 2/2.
- `npm run test:battlefields:workspace` — PASS; backend 6/6 and frontend 4/4.
- `npm run test:battlefields:chat-ui` — PASS; backend 6/6 and frontend 8/8 total.
- `npm run lint:structure` — PASS.
- `npm run typecheck` — PASS.
- `npm run check` — PASS.
- `npm run build` — PASS.
- `npm run build --workspace backend` — PASS.
- `git diff --check` — PASS; no output.
- required trailing-whitespace grep across the 51H-B1 and 51H-B2 reports — PASS; no output.

## Risks and Deferred Work

- Today is a live composite of several existing authorities. The per-source and per-section bounds prevent unbounded reads, but real-scale query timing should be measured before index decisions.
- The three-day follow-up rule is the current documented default projection; future configurable policy persistence remains separate work.
- A source outside the bounded Timeline cannot be directly highlighted; current behavior opens the exact BattleField and reports the limitation truthfully.
- Audit findings preserve exact reference context in Review Center, while full audit resolution remains in the existing Audit compatibility surface.
- Stalled BattleFields remain deferred pending an approved deterministic rule.
- Directory, shared Entity Context, Intake convergence, Digital Transformation runtime, explicit AI Composer, Decision Presentation execution, analytics, and legacy route adaptation remain deferred.

## Next Recommended Phase

Phase 51H-B3 — Unified Directory Typed Projection & UI: implement bounded mixed People/Companies presentation while preserving separate Lead and Company authorities, deterministic search/filtering, profile compatibility handoff, exact related-BattleField entry, RTL/LTR, accessibility, and legacy compatibility. Do not combine B3 with Phase 51H-C, migration, or AI work.

## Final Status

**PASS.** Phase 51H-B2 implements a real deterministic Today action launchpad with exact BattleField and Review Center routing. It introduces no new business authority, mutation, AI execution, schema change, external action, or compatibility deletion.
