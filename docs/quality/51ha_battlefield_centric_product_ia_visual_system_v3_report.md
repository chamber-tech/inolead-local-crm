# Phase 51H-A — BattleField-Centric Product IA & Visual System v3 Report

## Phase, Date, and Status

- Phase: `51H-A`
- Date: 2026-08-08
- Status: **PASS**
- Branch: `feat/phase51ha-battlefield-centric-product-ia`
- Required base: `272596e docs: define digital transformation data contracts`

This was an architecture and documentation-only phase. BattleField-centric v3 is approved target architecture, not proof of runtime implementation.

## Objective

Lock the next-generation product information architecture and Visual System v3 before frontend convergence: reduce the product to BattleField Workspace, Today, Directory, Review Center, and Settings; define contextual Person/Company and Intake surfaces; preserve exact data authorities and compatibility; classify legacy modules; and provide implementable visual, responsive, accessibility, overlay, and route-transition contracts.

## Scope

The phase created one UI/UX authority document, patched existing product/context/status documents without erasing history, indexed this report, inspected current UI/source behavior, and ran all required repository checks. It did not implement frontend, backend, route, migration, schema, database, prompt, provider, AI, or integration behavior.

## Sources Inspected

Required documents were read in the mandated order:

1. `AGENTS.md`
2. `docs/PROJECT_INSTRUCTIONS.md`
3. `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
4. `docs/INOLEAD_PRODUCT_VISION_V2.md`
5. `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`
6. `docs/INOLEAD_UI_UX_SYSTEM_V2.md`
7. `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`
8. `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md`
9. `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md`
10. `docs/quality/CURRENT_PROJECT_STATUS.md`
11. `docs/quality/QUALITY_REPORTS_INDEX.md`
12. `docs/quality/51gui_chat_first_battlefield_workspace_navigation_convergence_report.md`
13. `docs/quality/51gb_digital_transformation_persistence_typed_contracts_report.md`

Current source inspected included:

- application shell, page-state routes, AppShell, SidebarNav, CommandBar, global search/Ask/notifications, and BattleField History;
- Dashboard page, Business Pulse, AI Decision Workspace, Opportunity Intelligence Map, Revenue Momentum, AI Workforce, Trust/Evidence, action queues, APIs, and backend operational read model;
- All Leads Work Queue, queue taxonomy, filters, Deck/List/Table modes, operational actions, and Lead Profile intelligence/context components;
- Companies list/cards, Company Profile, B3, Company InoFit, relationships, evidence, and actions;
- Lead Automation PDF, multi-PDF, Existing Lead, Manual Lead, matching, P3/B3/InoFit, outreach, Content Quality, Save to CRM, draft/resume, and duplicate review flows;
- BattleField Workspace, compact header, unified stream, disabled Composer, Context Drawer, exact-ID behavior, Review surface, and presentation contracts;
- current tokens, Premium surfaces, responsive CSS, and GlassModal/SideDrawer primitives;
- deterministic global search backend groups and frontend contracts.

`.env`, `.env.local`, credentials, secrets, runtime SQLite data, and local uploads were not inspected.

## Current UI Assessment

- Phase 51G-UI has a real exact-ID, chat-first BattleField workspace with a unified stored Communication Event stream, scroll restoration, disabled non-executing Composer, on-demand Context Drawer, and separate Review surface.
- The shell is partly BattleField-centric but still exposes module-oriented System navigation. `+ New BattleField` currently hands off to the legacy Lead Automation page.
- Dashboard combines useful deterministic operational queues with reporting-oriented Business Pulse, revenue, map, funnel, workforce, and evidence sections. Most current actions route to legacy modules rather than an exact BattleField/event.
- All Leads combines nine operational buckets, three visual modes, and engagement actions. Lead Profile duplicates an operational workspace.
- Companies uses large intelligence/action cards; Company Profile duplicates another full workspace.
- Intake has valuable safe PDF, batch, manual/existing Lead, review, duplicate, and draft/resume capabilities, but is a standalone destination.
- Global search is deterministic and broader than Lead-only, but lacks canonical BattleField/Opportunity groups and routes many results to legacy pages.
- Current overlays handle Escape, focus restoration, and body scroll lock, but lack a complete focus trap and inert-background contract.
- Current styles already provide warm neutrals, Coral/Cyan, token scales, glass, responsive breakpoints, and reduced motion. V3 consolidates and extends them rather than assuming a blank design system.

## IA Decisions and Canonical Surfaces

Canonical target surfaces are:

1. BattleField Workspace;
2. Today;
3. Directory;
4. Review Center;
5. Settings.

Contextual surfaces are Person Context, Company Context, event/artifact detail and editing, and New BattleField/Intake. Analytics is deferred as an optional secondary surface. Digital Transformation and AI are contextual capabilities, not top-level modules.

## Sidebar Decision

The final sidebar contains Brand, `+ New BattleField`, scoped BattleField Search, dominant Pinned/Today/Yesterday/Previous 7 Days History, then Today, Directory, Review Center, Settings, and a compact Profile/account utility. History rows contain identity, Stage, and micro due/needs-action signals. Full action cards remain in Today.

## Dashboard / Today Decision

Dashboard becomes Today, an exact-BattleField action launchpad. Each item must state why it appears, what is unresolved, due/freshness context, exact BattleField, and available deterministic action.

| Current element | Decision |
| --- | --- |
| Business Pulse | Remove from Today; retain only individual actionable risks. |
| Recorded Revenue | Future Analytics. |
| Active Opportunities | Future Analytics/context, not Today KPI. |
| Automation Coverage | Remove; failures go to Today/Review and health to Settings. |
| Critical Risks | Keep only as exact actionable Today items. |
| AI Decision Workspace | Transform into restrained hero next-action widget. |
| Opportunity Intelligence Map | Future Analytics/Portfolio Intelligence. |
| Revenue Momentum and funnel counts | Future Analytics. |
| AI Workforce | Remove from primary Today. |
| Trust & Evidence Center | Move into Entity/BattleField Context, Decision Presentation, and Review Center. |
| Deterministic action queues | Keep and adapt to exact BattleField focus. |

## Directory Decision

All Leads and Companies converge into one typed presentation union with `All`, `People`, and `Companies` modes, a compact mixed list, search-first behavior, and an optional wide-screen compact table. Underlying `leads` and `companies` remain separate. Directory provides lookup, context, related BattleFields, missing-intelligence discovery, basic CRM maintenance, and New BattleField entry—never engagement workflow duplication.

## All Leads Disposition

- Replied/Meeting Potential and Follow-up Due → Today plus History indicator.
- Needs Company Match → Review Center plus optional Directory quality filter.
- Needs Message → BattleField.
- Needs Improvement → BattleField for content, Review Center for systemic defects.
- Ready to Send → Today when due; otherwise BattleField/History.
- Awaiting Reply → History status.
- Needs Intelligence → Directory/Context; Review Center only when blocking/stale/conflicting.
- Archive/Nurture → Directory filter and closed/nurture BattleField history.

The current operational Work Queue is not recreated in Directory.

## Companies Decision

Directory shows compact Company identity/status. B3, Company InoFit, best entry, evidence, known People, Opportunities, and BattleFields move to Company Context. Find Contacts is contextual. Today shows a Company only through an exact actionable BattleField/blocker. Free-text current industry is not claimed to be reviewed classification.

## Profile / Context Decision

Person and Company use shared responsive context architecture: large right Drawer for routine desktop inspection, expanded full-height workspace overlay for deep detail, full-screen mobile, and the same container rendered full-page for direct compatibility routes. Opening within a BattleField preserves selected BattleField, Timeline scroll, safe Composer draft, navigation state, and return focus.

Profile cards are not copied wholesale. Identity/intelligence become progressive context, engagement decisions move to BattleField/typed Decision Presentation, evidence becomes expandable context, and duplicate operational controls are removed.

## Intake and New BattleField Decision

Intake becomes a capability accessed from `+ New BattleField`, Composer `+`, and contextual Directory controls. Exact flow is source → Lead → Company → existing or explicitly created Opportunity → exact identity review → BattleField creation → exact BattleField landing. No incomplete identity or guessing is allowed.

Single PDF, multi-PDF, Existing Lead, Manual Lead, and resumable drafts are supported-current capabilities requiring UI adaptation. Existing Company selection and Manual Company/Context require exact adapters. Attach document and Add note/context are future capabilities requiring authority and Timeline contracts. Multi-PDF uses an expanded overlay/full-screen flow, never a small popover. Uploading alone never runs AI or creates records/BattleFields.

## Review Center Decision

Review Center converges Mapping, data quality, failed actions, activation/governance, stale conflicts, unresolved classification, Audit/Data Quality, and future Digital Transformation review. Today may surface urgency; Review Center owns correction/reconciliation detail.

## Global Search Decision

Global Search remains deterministic and backend-driven. Target groups are BattleFields, People, Companies, and Opportunities, with Artifacts possible later. Typed results clearly identify entity type and safe actions. Sidebar search remains BattleField-scoped. No AI runs on typing.

## Global Ask Decision

Inside a BattleField, Ask focuses the Composer. Outside, it is a read-only deterministic command/search assistant. Engagement-specific AI requires selecting or creating a BattleField. It has no independent engagement history and no implicit AI execution.

## Route Matrix

| Current route/surface | Target | Transition status |
| --- | --- | --- |
| `dashboard` | Today | Current key/alias; future canonical relabel after QA. |
| `leads` | Directory · People | Compatibility; future redirect candidate. |
| `companies` | Directory · Companies | Compatibility; future redirect candidate. |
| `profile` | Person Context | Direct compatibility container; future adapter. |
| `companyProfile` | Company Context | Direct compatibility container; future adapter. |
| `automation` | New BattleField/Intake | Compatibility until parity; future redirect candidate. |
| `conversations` | BattleField Timeline | Compatibility; future exact-BattleField adapter. |
| `meetings` | BattleField meeting workflow | Compatibility; future exact-BattleField adapter. |
| `proposals` | BattleField Artifacts | Compatibility; future exact-BattleField adapter. |
| `battlefields` | Review Center | Canonical target under new label; compatibility alias. |
| `battlefieldWorkspace` | BattleField Workspace | Keep canonical and exact-ID. |
| `settings` | Settings | Keep canonical. |
| `audit` | Review Center subview | Compatibility; future redirect candidate. |
| `emails` | BattleField communication/Settings | Compatibility. |
| `logs` | Settings Integration Health | Compatibility. |
| `archived` | Directory archive/nurture filter | Compatibility. |

No redirect or deletion occurred. Deprecation requires nav removal, replacement, compatibility QA, optional redirect, then separately approved removal.

## Visual System v3

The target is Warm Minimal Glass + Widget Intelligence + Editorial Typography + Pastel Semantic Accents.

- 70% light warm foundation;
- 20% ink/structural contrast by visual weight;
- 10% controlled semantic pastel accents.

Coral means action/urgent, Cyan intelligence/evidence/focus, Sage success/ready, Lavender AI/generated/synthesis, Sand review/uncertainty, Peach relationship/context, and muted rose true error/destructive. Color is never the only signal.

Glass is restricted to Drawers, overlays, menus, floating Composer/command surfaces, and selected temporary panels. Widgets use differentiated hero, wide-action, standard-context, compact-status, inline, and micro classes. Equal-card KPI grids, saturated pages, and glass-everywhere are rejected.

## Overlay, Responsive, RTL/LTR, and Accessibility Decisions

Desktop uses Popover, Modal, Right Drawer, and Expanded Workspace Overlay; mobile uses Bottom Sheet, Full-height Sheet, and Full-screen Overlay. Required behaviors include topmost Escape, focus trap, inert background, scroll lock, focus return, safe destructive confirmation, and restrained nesting.

Mobile is below 768px, Tablet 768–1199px, and Desktop 1200px+. Desktop uses History + primary surface + on-demand overlay; Tablet collapses navigation and converts Drawers to Sheets; Mobile uses single-column surfaces, History Sheet, full-screen Entity Context, and bottom-safe Composer.

V3 is direction-aware and uses logical properties. Persian RTL and mixed-script wrapping are required across every canonical/context surface. Accessibility targets WCAG 2.2 AA intent, visible focus, semantic/non-color status, practical 44px touch targets, reduced motion/transparency, and complete overlay focus management.

## Migration and Implementation Impact

No migration or implementation occurred. Existing data authorities, schema, SQLite records, Digital Transformation contracts, route keys, pages, CSS, providers, and integrations are unchanged. The document provides a later frontend/read-model roadmap only.

## Rejected Alternatives

Rejected: separate Leads/Companies primary navigation; merged persistence; reporting Dashboard home; permanent top-level Intake; copying all Profile cards into Drawers; Digital Transformation or AI Agents top-level modules; permanent right context rails; equal-card grids; saturated SaaS palettes; glass on every surface; and immediate legacy route deletion.

## Implementation Phases

1. 51H-B1 shell/navigation/search adapters.
2. 51H-B2 Today exact-BattleField read model and routing.
3. 51H-B3 Directory typed projection and UI.
4. 51H-C1 shared Entity Context and state restoration.
5. 51H-C2 New BattleField/Intake and Composer `+` adapters.
6. Separate 51G-BI, 51G-C, 51G-D, and 51G-E Digital Transformation/AI/Decision Presentation sequence.

## Files Created

- `docs/INOLEAD_PRODUCT_IA_AND_VISUAL_SYSTEM_V3.md`
- `docs/quality/51ha_battlefield_centric_product_ia_visual_system_v3_report.md`

## Files Changed

- `docs/INOLEAD_PRODUCT_VISION_V2.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/INOLEAD_UI_UX_SYSTEM_V2.md` — supersession notice only
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- all `frontend/` runtime source and styles;
- all `backend/` runtime source;
- `package.json` and workspace manifests;
- migrations, SQLite files, and runtime data;
- AI prompts, provider routing, and integrations;
- `frontend/src/pages/legacy-pages.tsx`;
- `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md`;
- `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md`;
- Git history and remote branches.

## Mandatory Command Results

Commands were run fresh after the architecture patches and before this report was written.

| Command | Exact result |
| --- | --- |
| `npm run lint:structure` | PASS — exit 0; `Structure lint passed.` |
| `npm run typecheck` | PASS — exit 0; backend `tsc --noEmit` passed; frontend transformed 1720 modules and built successfully. |
| `npm run check` | PASS — exit 0; backend check passed; frontend transformed 1720 modules and built successfully. |
| `npm run build` | PASS — exit 0; backend build passed; frontend transformed 1720 modules and built successfully. |
| `git diff --check` | PASS — exit 0; no output. |

## Manual Safety Verification

- No backend runtime source changed.
- No frontend runtime source or CSS changed.
- No route changed.
- No migration was created.
- No SQLite database was opened or mutated.
- No AI/provider call occurred.
- No external mutation occurred.
- No legacy page was deleted; `legacy-pages.tsx` is unchanged.
- Phase 51G-A/51G-B Digital Transformation contracts are unchanged; only their future UI placement is referenced.
- `.env.local` and `.env` were not inspected.
- `WebAdress` is unchanged.
- No commit or push occurred.

## Known Risks

- Current operational Dashboard items often lack exact BattleField/event focus and still route to legacy modules.
- Global Search needs typed BattleField/Opportunity groups and exact routing.
- Directory needs a dedicated backend presentation projection without creating a generic entity authority.
- Overlay primitives require full focus trapping, inert background, and topmost-stack behavior.
- Existing page-specific responsive breakpoints and token families need controlled consolidation.
- Intake parity is broad; moving it prematurely could regress PDF/batch/draft/duplicate safety.
- Direct profile compatibility must preserve deep links while contextual opening preserves BattleField state.

## Deferred Work

Runtime shell/navigation changes, Today and Directory read models/UI, Entity Context, New BattleField/Intake adapters, Composer `+`, route aliases/redirects, search extensions, CSS/token implementation, visual/browser QA, Analytics, Digital Transformation implementation, explicit AI Composer, and Decision Presentation are deferred.

## Final Status

**PASS.** Phase 51H-A resolves the target canonical surfaces, navigation, Today, Directory, Entity Context, Intake, Review Center, route transition, legacy disposition, Visual System v3, authority preservation, and phased implementation roadmap. No runtime behavior or data changed. The phase is complete but uncommitted and unpushed as required.
