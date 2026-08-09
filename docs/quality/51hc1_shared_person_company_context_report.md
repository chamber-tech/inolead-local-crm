# Phase 51H-C1 — Shared Person & Company Context Architecture and Runtime Convergence

## Phase and Status

- Phase ID: `51H-C1`
- Date: 2026-08-10
- Status: PASS
- Branch: `feat/phase51hc1-person-company-context`
- Starting HEAD: `2cf8316445d9223a20c6e925c09abd266c38cb75`
- Required ancestor: `86751d0d1294adeda75db543f109030979c0c13e` — verified with exit code 0
- Commit or push: deliberately not performed

## Objective

Implement one shared Person and Company Context architecture that replaces the rendered profile bodies without deleting their compatibility routes or source history. Context must be typed, bounded, read-only, responsive, keyboard-safe, exact-BattleField aware, and faithful to existing persistence authorities. The phase must not implement Intake convergence, AI Composer behavior, schema changes, or external actions.

## Scope

- Add typed read-only backend projections for Person and Company Context.
- Add one frontend Entity Context implementation for Drawer, expanded overlay, mobile full-screen, and direct compatibility-page modes.
- Support Person-to-Company and Company-to-Person traversal within one bounded local context stack.
- Preserve Directory and BattleField state when Context opens and closes.
- Keep engagement actions inside exact BattleFields.
- Adapt `profile` and `companyProfile` page-state routes to the shared container.
- Add source-contract and backend fixture tests.
- Update current architecture and quality documentation.

## Preconditions and Architecture Review

The branch, worktree, starting HEAD, and required ancestry were checked before implementation. The only commit difference above the required baseline was documentation whitespace, so no incompatible pre-phase runtime work was present.

Current source confirmed these authority boundaries:

- Person authority: `leads`.
- Company authority: `companies`.
- Explicit primary Person-to-Company relationship: `leads.primary_company_id` only.
- Opportunity authority: existing `opportunities` and `opportunity_leads`.
- Engagement identity: exact persisted `battlefields` IDs.
- Timeline authority: `communication_events`.
- Artifact authorities: existing `sales_artifacts`, `artifact_versions`, and related records.
- Content Quality authority: `content_quality_checks`, with non-Boolean status.
- P3, B3, InoFit, evidence, Mapping, and audit data remain in their existing sources.

The previous `LeadProfilePage` and `CompanyProfilePage` were page-specific presentations with duplicated context/navigation responsibility. They remain preserved source history, but the app no longer renders them as the canonical or direct-route profile bodies.

## Shared Runtime Architecture

The backend exposes:

- `GET /api/entity-context/person/:id`
- `GET /api/entity-context/company/:id`

Both routes return typed presentation contracts, use bounded deterministic queries, and return a safe typed `404` for a missing authority record. They perform no AI/provider call, enrichment, mutation, or external action.

The frontend uses one `EntityContextHost` and one shared `EntityContextPage`. Supported modes are:

- desktop right Drawer;
- expanded workspace overlay;
- mobile full-screen Context;
- full-page direct compatibility route.

The local traversal stack is capped at six entries. Back navigation, close, expansion, Escape, focus containment, background isolation, body-scroll restoration, and invoking-control focus restoration are shared behaviors rather than page-specific copies.

## Person Contract

The Person projection includes source-backed identity/contact fields, explicit primary Company, relationship summary, stored P3 availability/presentation, public evidence, a bounded communication summary, related Opportunities, exact BattleFields, and data quality.

Legacy `leads.company` free text is never used to infer Company identity. Communication entries join through exact persisted BattleFields and `communication_events`; they do not create a second Timeline. A BattleField action always carries its exact stored ID.

## Company Contract

The Company projection includes source-backed identity, legacy CRM industry text and semantics, stored B3 and Company InoFit availability/presentation, explicitly linked People, Opportunities, exact BattleFields, Artifacts, evidence, data quality, and an honest unavailable placeholder for future Digital Transformation context.

Company People use only `leads.primary_company_id`. Existing `companies.industry` is labeled `legacy_crm_free_text`, not reviewed classification. No relationship, reviewed Industry, Transformation Map, or engagement identity is inferred from prose.

## Bounds and Truthful Totals

The projection bounds are:

- BattleFields: 12
- Opportunities: 12
- recent communication events: 5
- evidence: 12
- Company People: 12
- Company Artifacts: 12
- local Person/Company traversal stack: 6

List bounds do not redefine totals. Where totals are exposed, they come from separate source counts rather than the displayed array length.

## State Preservation and Compatibility

- Directory query, mode, filters, and underlying result state remain mounted while Context is open.
- The selected exact BattleField, Timeline state, safe local composer draft, and invoking focus origin remain intact while Context is open.
- Opening Entity Context closes the older BattleField Context Drawer first, preventing nested large overlays.
- Closing or pressing Escape restores focus to the invoking identity control.
- `profile` and `companyProfile` still exist as direct page-state compatibility routes and render the same shared full-page Context.
- No route, old profile source file, persistence record, or compatibility surface was deleted.

## Accessibility, Direction, and Responsive QA

Synthetic, read-only browser fixtures were used; no customer record or external service was mutated.

Verified behavior:

- 1440×900: 520×876 Drawer, 12 px top/right inset, no document overflow.
- 1366×768: 520×744 Drawer, no document overflow.
- 1280×800: 520×776 Drawer, no document overflow.
- 1024×768: 520×744 Drawer, no document overflow.
- 390×844: exact 390×844 mobile full-screen Context, no document overflow.
- Drawer, expanded overlay, full-page compatibility, and mobile full-screen modes.
- Person-to-Company-to-Person same-stack traversal and Back behavior.
- Directory search-state restoration and BattleField selection/composer-state restoration.
- Escape close, focus restoration, background `inert`/`aria-hidden`, and body-scroll unlock.
- English/LTR, Persian/RTL, and mixed-script content.
- Full and deterministic empty Person/Company states.
- Stored P3, B3, InoFit, evidence, multiple/zero exact BattleFields, Artifact, and blocked/unknown quality states.
- No send, generation, Stage-change, or mutation control inside Entity Context.
- Browser warning/error console remained empty.

No screenshot or runtime archive was created.

## Files Created

- `backend/src/routes/entityContext.routes.ts`
- `backend/src/services/entityContext.service.ts`
- `backend/src/tests/entityContext.test.ts`
- `frontend/src/api/entityContext.api.ts`
- `frontend/src/components/entity-context/EntityContext.tsx`
- `frontend/src/components/entity-context/index.ts`
- `frontend/src/styles/entity-context.css`
- `frontend/src/tests/entityContext.contracts.test.ts`
- `frontend/src/types/entityContext.ts`
- `docs/quality/51hc1_shared_person_company_context_report.md`

## Files Updated

- `backend/package.json`
- `backend/src/app.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/components/battlefield/BattleFieldCompactHeader.tsx`
- `frontend/src/pages/BattleFieldWorkspacePage.tsx`
- `frontend/src/styles/battlefield-workspace.css`
- `package.json`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/INOLEAD_PRODUCT_IA_AND_VISUAL_SYSTEM_V3.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- SQLite databases, migrations, migration registry, and runtime data.
- `frontend/src/pages/legacy-pages.tsx`.
- Preserved Lead Profile and Company Profile source files.
- Opportunity, BattleField, Timeline, Artifact, Content Quality, provider-routing, and external-integration authorities.
- Intake/Automation runtime and Composer behavior.
- `.env`, `.env.local`, credentials, tokens, local uploads, and source archives.

## Safety and Provider Decisions

- No implicit AI execution was added.
- No AI provider call was required.
- No AI runs on load, mount, typing, traversal, Drawer open, Timeline view, or route compatibility render.
- No local or external mutation, auto-send, Stage transition, Opportunity update, Timeline write, or silent draft generation occurs.
- No Google, Gmail, Calendar, Meet, Docs, Slides, Drive, Sheets, LinkedIn, or WhatsApp mutation occurred.
- Provider routing is unchanged. Google/Gemini/Vertex and Azure OpenAI retain current routed roles; AWS Bedrock remains reserved/pending.
- `.env.local` and other secret-bearing files were not inspected.
- `WebAdress` remains unchanged.

## Data and Migration Impact

No schema, migration, SQLite data, backfill, index, persistence authority, or synchronization behavior changed. This phase is a read-projection and UI-convergence implementation only. It does not create a generic entity model, a parallel Timeline, a parallel Artifact model, or a Boolean Content Quality shortcut.

## Automated Validation

All results below were produced in this phase and were not reused from an earlier phase.

| Command | Exact result |
| --- | --- |
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS; backend TypeScript check and frontend production transform/build completed |
| `npm run check` | PASS |
| `npm run build` | PASS |
| `npm run build --workspace backend` | PASS |
| `npm run test:entity-context` | PASS; backend 4/4 and frontend 5/5 |
| `npm run test:directory` | PASS; backend 4/4 and frontend 4/4 |
| `npm run test:today` | PASS; backend 3/3 and frontend 3/3 |
| `npm run test:ia-convergence` | PASS; 4/4 |
| `npm run test:battlefields` | PASS; 6/6 |
| `npm run test:battlefields:legacy-validation` | PASS; 12/12 |
| `npm run test:battlefields:commands` | PASS; 6/6 |
| `npm run test:battlefields:review` | PASS; backend 3/3 and frontend 2/2 |
| `npm run test:battlefields:workspace` | PASS; backend 6/6 and frontend 4/4 |
| `npm run test:battlefields:chat-ui` | PASS; backend 6/6 and frontend 8/8 |
| `git diff --check` | PASS; no output |

The Entity Context backend fixture tests cover exact/read-only Person projection, rejection of free-text Company inference, Company authority and bounds with exact BattleField IDs, and honest unknown quality when optional sources are absent. Frontend contract tests cover shared modes, typed API integration, compatibility-route reuse, exact-BattleField handoff/state preservation, and no engagement actions in Context.

## Known Risks

- The shared projection intentionally reads several mature legacy tables. Future schema changes in those authorities require projection contract tests to remain synchronized.
- Stored historical P3/B3/InoFit presentations vary in shape; C1 renders only safe bounded presentation text and availability, not a new Decision Presentation contract.
- Direct compatibility routing remains page-state based and does not add browser-router deep-link semantics.
- The old profile source remains in the repository for compatibility history; a later separately approved cleanup may remove it only after route and bookmark policy is settled.

## Deferred Work

- New BattleField/Intake overlay and Composer `+` adapters.
- Any explicit AI Composer execution or typed Decision Presentation generation.
- Digital Transformation persistence/runtime.
- Engagement actions, editing, enrichment, and mutations inside Entity Context.
- Route deletion, redirects, or old-profile source removal.
- Any schema or migration work.

## Next Recommended Phase

Phase 51H-C2 — New BattleField/Intake Overlay and Composer `+` Adapters. Begin with a fresh inspection of current Intake/Automation source, PDF and batch flows, duplicate handling, draft/resume behavior, exact Lead/Company/Opportunity validation, and existing explicit AI boundaries. Preserve the `automation` compatibility route and do not combine C2 with AI Composer, Digital Transformation persistence, or route removal.

## Final Status

PASS. Phase 51H-C1 is complete within its approved runtime and documentation scope. Shared Person and Company Context is implemented and validated; no schema, SQLite data, AI/provider execution, external mutation, Stage change, route deletion, Intake refactor, commit, or push occurred.
