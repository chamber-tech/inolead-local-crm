# InoLead Product Information Architecture & Visual System v3

Status: approved target architecture as of Phase 51H-A, with implementation-state clarifications through Phase 51H-C2. This document remains the target UI/UX authority; source and quality reports prove individual runtime slices.

## 1. Purpose and Authority

InoLead is organized around engagements and exact BattleFields, not a collection of disconnected CRM modules. Phase 51H-A locks the product information architecture, presentation contracts, visual language, responsive behavior, and transition strategy before runtime convergence begins.

This is an experience-layer convergence, not a data-model collapse. Current source and quality reports remain implementation truth. Existing routes, pages, records, migrations, integrations, and compatibility surfaces remain active until a later implementation report proves otherwise.

## 2. Product Mental Model

```text
InoLead
├── BattleFields
│   ├── conversations, replies, and follow-up
│   ├── meetings and preparation
│   ├── proposals and versioned artifacts
│   ├── actions and confirmations
│   ├── intelligence and evidence
│   ├── Digital Transformation context
│   └── one unified Timeline
├── Today
│   └── things requiring judgment now
├── Directory
│   └── People and Companies
├── Review Center
│   └── mapping, data quality, governance, and operational review
└── Settings
```

Lead Intake is a capability. Person and Company profiles become context surfaces. Meetings, communications, proposals, artifacts, AI work, decisions, and engagement actions converge into the exact BattleField.

## 3. Non-Negotiable Authority Boundaries

| Concern | Data authority | Target presentation authority |
| --- | --- | --- |
| Person | `leads` | Person Context and Directory |
| Company/account | `companies` | Company Context and Directory |
| Commercial opportunity | `opportunities` and existing relationship records | Opportunity context inside BattleField/Company Context |
| Engagement | `battlefields` with `Lead + Company + existing Opportunity` | Chat-first BattleField Workspace |
| Timeline | `communication_events` | Unified BattleField Timeline |
| Artifacts | `sales_artifacts`, `artifact_versions`, `artifact_exports` | BattleField Artifact Cards and expanded editor |
| Quality | `content_quality_checks` | Non-Boolean quality state and findings |

Lead and Company persistence must not be merged. No generic `entity` table is approved. `WebAdress` must not be renamed. Directory is a discriminated presentation union, not a new persistence authority. Engagement history shown in Entity Context is a concise projection and never an alternative Timeline.

## 4. Canonical Product Surfaces

The final canonical surfaces are:

1. **BattleField Workspace** — primary engagement workspace and operational Timeline.
2. **Today** — deterministic launchpad for work requiring judgment now.
3. **Directory** — searchable People and Companies presentation.
4. **Review Center** — correction, reconciliation, governance, and structured review.
5. **Settings** — configuration, profile/account controls, integration health, and administrative settings.

Contextual surfaces include Person Context, Company Context, event detail, artifact editing, and New BattleField/Intake. Analytics is not a canonical surface in this phase. A later secondary Analytics or Portfolio Intelligence surface may be justified by validated user needs.

## 5. Final Persistent Navigation

The persistent sidebar is intentionally small:

```text
InoLead

+ New BattleField
Search BattleFields

PINNED
BattleField…

TODAY
BattleField…

YESTERDAY
BattleField…

PREVIOUS 7 DAYS
BattleField…

────────────────
Today
Directory
Review Center
Settings
Profile / account control
```

BattleField History is visually dominant. History rows show compact identity, lifecycle stage, and at most small due or needs-action signals. Search in this zone is scoped to BattleFields. Older history remains reachable through scoped search or progressive expansion rather than competing with current work.

The bottom Profile/account control is a utility adjacent to Settings, not another primary module. The sidebar does not contain full action cards, queue explanations, reporting metrics, or duplicated Today sections.

### 5.1 Sidebar Versus Today

| Sidebar History | Today |
| --- | --- |
| BattleField identity | Exact BattleField identity plus focused event/action |
| Lifecycle stage | Why the item appears |
| Small reply/follow-up/due indicator | What is unresolved and when it is due |
| Needs-action marker | Deterministic next step and available action |
| Recency and pinning | Structured prioritization without an undocumented formula |

## 6. BattleField Workspace

The BattleField Workspace remains the primary surface. It preserves the chat-first shell established in Phase 51G-UI: exact BattleField identity, compact header, unified Timeline, floating composer, and on-demand Context Drawer. There is no permanent right-side context rail.

Current implementation already provides an exact-ID workspace, stored scroll restoration, readable `communication_events` projections, a disabled future composer, explicit inbound-reply capture, reviewed copy/send controls, and on-demand context. These facts do not imply that the v3 navigation, AI Composer, Entity Context, or intake convergence is implemented.

All engagement actions discovered elsewhere should focus the exact BattleField and, when available, the relevant Timeline event, Action Request, artifact, or context. No fallback identity may be guessed.

## 7. Today — Action Command Center

Dashboard is superseded in the target IA by **Today**. Today answers: “What requires my attention now?” It is not a reporting dashboard and does not own the workflows it launches.

Target sections may include:

- replies needing attention;
- follow-ups due;
- meetings requiring preparation;
- proposals or artifacts awaiting review;
- blocked content;
- failed local actions;
- urgent mapping or data-quality blockers;
- stalled BattleFields;
- upcoming commitments.

Every item must explain why it appears, what is unresolved, the exact BattleField, freshness/due context, and the deterministic action available. An operational item opens that BattleField with the relevant context focused. Queue inclusion and ordering must be deterministic and explainable; a future measurement specification must define any ranking weights.

### 7.1 Current Dashboard Component Disposition

| Current element | Disposition | Target reasoning/location |
| --- | --- | --- |
| Business Pulse | REMOVE from Today | The composite reporting strip does not answer an immediate-action question. Its actionable risks become individual Today items. |
| Recorded Revenue | FUTURE ANALYTICS | Portfolio reporting, not a Today action. |
| Active Opportunities | FUTURE ANALYTICS | A portfolio measure; exact active opportunities remain visible in context and Directory. |
| Automation Coverage | REMOVE | Not a primary product outcome. Operational failures belong in Today or Review Center; configuration health belongs in Settings. |
| Critical Risks | KEEP IN TODAY, transformed | Only concrete unresolved risks with exact BattleField and action; no decorative count-only KPI. |
| AI Decision Workspace | KEEP IN TODAY, transformed | Becomes one restrained hero next-action widget using deterministic/explainable context and exact BattleField routing. |
| Opportunity Intelligence Map | FUTURE ANALYTICS | Portfolio Intelligence only if it later supports a clear decision. |
| Revenue Momentum | FUTURE ANALYTICS | Reporting, not operational attention. |
| Funnel counts | FUTURE ANALYTICS | Remove from Today; retain only if a later analytics specification justifies them. |
| AI Workforce | REMOVE | AI is a capability, not an organization chart. Show provider/action status only when an error or review is operationally relevant. |
| Trust & Evidence Center | MOVE | Evidence moves close to Person/Company/BattleField context, Decision Presentation, and Review Center. |
| Current decision/action queues | KEEP IN TODAY, transformed | Reuse deterministic criteria where valid, but route to exact BattleFields instead of legacy module pages. |

Phase 51H-B2 implements a dedicated bounded Today projection for stored replies, follow-ups, meeting preparation, Artifact review, blocked Content Quality, failed local actions, Mapping/data-quality review, and upcoming stored meetings. It uses exact persisted BattleField IDs or exact Review Center references, deterministic urgency/time/stable-ID ordering, and source-backed optional focus. The legacy Dashboard source remains compatible but its reporting body is no longer the canonical Today presentation. Stalled BattleFields remain deferred until an approved deterministic rule exists.

## 8. Directory — People and Companies

Directory replaces separate top-level All Leads and Companies experiences. It supports discovery, lookup, filtering, relationship inspection, missing-intelligence discovery, basic CRM management, opening context, finding related BattleFields, and starting a New BattleField. It does not perform outreach, meetings, proposals, or engagement workflows.

The presentation contract is a discriminated union:

```ts
// Conceptual presentation contract; not an implemented runtime type.
type DirectoryItem = PersonDirectoryItem | CompanyDirectoryItem;

interface DirectoryItemBase {
  kind: "person" | "company";
  id: number;
  label: string;
  location?: string;
  activeBattlefieldCount: number;
  latestActivityAt?: string;
  dataQuality: "clear" | "attention" | "blocked" | "unknown";
}

interface PersonDirectoryItem extends DirectoryItemBase {
  kind: "person";
  role?: string;
  primaryCompany?: { id: number; label: string };
  priority?: string;
  relationshipState?: string;
  intelligenceState?: string;
}

interface CompanyDirectoryItem extends DirectoryItemBase {
  kind: "company";
  industry?: string;
  knownPeopleCount: number;
  activeOpportunityCount: number;
  b3State?: string;
  inofitState?: string;
}
```

This contract is typed UI projection only. It does not create a shared entity table.

### 8.1 Modes and Density

Directory is search-first with `All`, `People`, and `Companies` modes. The default is a compact mixed list with clear type labels; a compact table may be offered on wide screens. Large card decks and operational bucket dashboards are rejected. Mobile uses a single list.

Primary actions are Open Person Context, Open Company Context, Open related BattleField, Create/select Opportunity, Start New BattleField, and basic CRM maintenance. Missing intelligence may be filtered, but running AI remains an explicit contextual action.

### 8.2 All Leads Queue Disposition

| Current All Leads bucket | Target disposition |
| --- | --- |
| Replied / Meeting Potential | Today plus History needs-action indicator; work occurs in BattleField. |
| Follow-up Due | Today plus History due indicator; work occurs in BattleField. |
| Needs Company Match | Review Center; optional Directory data-quality filter. |
| Needs Message | BattleField; History may show needs-action. |
| Needs Improvement | BattleField for content work; Review Center for systemic quality/mapping defects. |
| Ready to Send | Today when due/required; otherwise BattleField and compact History state. |
| Awaiting Reply | History status; not automatically a Today item. |
| Needs Intelligence | Directory/context filter; Review Center only when stale, conflicting, or blocking. |
| Archive / Nurture | Directory filter and closed/nurture BattleField history where applicable. |

The nine-bucket Work Queue is not recreated inside Directory.

### 8.3 Companies Disposition

Directory Company rows show compact identity, industry when reviewed, location, known-people count, active Opportunity/BattleField count, intelligence readiness, and data-quality signals. B3, Company InoFit, best entry, evidence, people, Opportunities, and related BattleFields belong in Company Context. “Find Contacts” becomes a contextual Company action. A company appears in Today only when an exact action is required.

Current free-text `companies.industry` must not be presented as a reviewed classification. Reviewed Industry Classification and Digital Transformation placement are target contracts whose availability depends on later implementation reports.

## 9. Person Context

Person Context replaces Lead Profile as the target presentation. During routine BattleField inspection it opens as a large right Drawer. Deep detail may expand into a full-height workspace overlay. On mobile it is full-screen. A direct compatibility route may render the same context container as a full page for bookmarks and external navigation.

Progressive sections are:

1. Identity and role/company;
2. contact details;
3. relationship summary;
4. P3 concise presentation;
5. public evidence;
6. communication summary;
7. related Opportunities and BattleFields;
8. data quality.

Communication summary is not a second Timeline. Engagement actions focus the related BattleField. Current Lead Profile Command, Decision, and Trust widgets must be decomposed: identity and cached intelligence become compact context; engagement decisions become BattleField/Decision Presentation cards; evidence moves to expandable evidence sections; duplicate operational controls are removed.

Opening and closing Person Context from a BattleField must preserve selected BattleField, Timeline scroll, safe composer draft, and focus origin.

Phase 51H-C1 implements this shared read-only Person Context across Drawer, expanded overlay, mobile full-screen, and direct `profile` compatibility modes. It uses a typed backend projection rooted in `leads`, resolves primary Company only through `leads.primary_company_id`, derives communication summary only through exact persisted BattleFields and `communication_events`, and exposes exact related BattleField actions without guessing. The former Lead Profile source remains preserved for compatibility history but is no longer rendered as the canonical or direct-route Person body.

## 10. Company Context

Company Context uses the same responsive container strategy: large right Drawer for routine inspection, expanded workspace overlay for deep detail, full-screen on mobile, and the shared container rendered by the direct compatibility route when necessary.

Progressive sections are:

1. overview and identity;
2. Industry and reviewed classification when available;
3. B3;
4. Company InoFit;
5. known People;
6. Opportunities and related BattleFields;
7. artifacts and evidence;
8. data quality;
9. future Digital Transformation context.

Long raw reports are not opened by default. Company Profile Command/Decision/Trust widgets are redistributed into compact context summaries, future typed Decision Presentation, evidence detail, and exact BattleField actions. Current Company Profile remains a compatibility surface until replacement QA.

Phase 51H-C1 implements the same shared read-only container for Company Context across Drawer, expanded overlay, mobile full-screen, and direct `companyProfile` compatibility modes. Its typed backend projection remains rooted in `companies`; existing `companies.industry` is labeled as legacy CRM free text rather than reviewed classification. People, Opportunities, BattleFields, Artifacts, evidence, B3, and InoFit are bounded source-backed projections. Future Digital Transformation context is an explicit unavailable placeholder rather than inferred runtime data. The former Company Profile source remains preserved for compatibility history but is no longer rendered as the canonical or direct-route Company body.

## 11. New BattleField and Intake

Lead Intake/Automation becomes a capability reached through `+ New BattleField`, the BattleField Composer `+`, and contextual Directory Add/Import controls. It does not remain a permanent canonical destination.

`+ New BattleField` opens a lightweight expanded workspace overlay:

```text
Source or selection
        ↓
Lead
        ↓
Company
        ↓
Existing Opportunity or explicit Opportunity creation
        ↓
Review exact Lead + Company + Opportunity identity
        ↓
Create BattleField
        ↓
Open the exact BattleField
```

No incomplete BattleField is created. Lead-to-Opportunity and Company-to-Opportunity relationships must be valid. Ambiguity enters Needs Mapping; no first/latest match or guessed identity is permitted.

### 11.1 Composer `+` Capability Matrix

| Capability | Current evidence | Target placement/status |
| --- | --- | --- |
| Upload one PDF | Supported in current intake | Adapt into small intake handoff; upload alone runs no AI. |
| Upload multiple PDFs | Supported with per-file review | Adapt into expanded overlay/sheet, never a small popover. |
| Existing Lead | Supported | Adapt into New BattleField selection. |
| Existing Company | Company records/selectors exist | Requires an exact typed selector and relationship adapter in New BattleField. |
| Manual Lead / Add Person | Supported | Adapt into New BattleField/Directory Add. |
| Manual Company / Context | Partial backend capability, no canonical Composer flow | Requires adaptation and explicit review. |
| Intake drafts / resume | Supported | Place under New BattleField → Recent drafts and Composer `+` → Intake drafts. |
| Attach document to BattleField | Not established as a canonical BattleField capability | Future; requires authority, storage, and Timeline contract. |
| Add note/context | No canonical Composer implementation | Future explicit local action with Timeline attribution. |

PDF selection/upload does not automatically run AI, save a Lead, create a Company or Opportunity, or create a BattleField. P3, matching, B3, InoFit, outreach drafting, and CRM application remain explicit reviewed steps. After successful exact-identity creation, ongoing work moves to the BattleField.

### 11.2 Batch and Draft Behavior

Multi-PDF import uses an Expanded Workspace Overlay on desktop and full-screen flow on mobile. It supports multiple files, per-file progress, editable identity review, duplicate resolution, and explicit application. Resumable drafts are visible inside New BattleField and the Composer `+` menu; draft support does not justify a top-level page.

Phase 51H-C2 implements this canonical overlay and Composer launcher. The runtime now supports exact existing Lead and Company selectors, exact existing Opportunity selection or explicit new Opportunity review, an atomic strongly confirmed create/link/reuse command, manual Person and minimal Company adapters, explicit single-PDF duplicate-check/Analyze separation, continuation from the existing reviewed multi-PDF batch, and JSON-backed draft resume. The `automation` page remains active for compatibility. AI Composer, Decision Presentation execution, and Digital Transformation runtime are not part of C2.

## 12. Review Center

Review Center evolves the current BattleFields Review and Audit/Data Quality capabilities. It owns detailed workflows for:

- Needs Mapping and unresolved identity;
- data quality and stale/conflicting classifications;
- failed local actions and replay-safe review;
- activation and governance;
- operational reconciliation;
- future Digital Transformation review queues;
- Audit & Data Quality.

Today may expose an urgent blocker with a link to Review Center detail, but Review Center owns correction and governance. It is secondary operational infrastructure, not the main sales workspace. Existing BattleFields review and Audit routes remain compatibility surfaces during transition.

## 13. Global Search Contract

Global Search is deterministic and backend-driven. It searches typed BattleFields, People, Companies, and Opportunities; Artifacts may be added later when exact BattleField routing is available. Results display type, identity, concise context, freshness, and safe actions. Search does not run AI on typing or selection.

The sidebar BattleField search is a narrower History tool. Global Search is cross-product. Current search already covers Leads, Companies, conversations, meetings, artifacts, briefs, audit, operations, and settings, but it routes many results to legacy modules and lacks canonical BattleField and Opportunity result groups. Later convergence must add exact BattleField focus and preserve deterministic behavior.

## 14. Global Ask InoLead Contract

Inside a BattleField, Ask InoLead focuses the BattleField Composer. Outside a BattleField, it remains a read-only deterministic command/search assistant for global questions. Engagement-specific AI requires selecting or creating a BattleField first.

Global Ask has no independent engagement history and does not become a competing AI workspace. No AI runs by default or while typing. Any future global AI synthesis requires explicit submission and must remain read-only unless a separately confirmed Action Request is created.

## 15. Route and Surface Transition Matrix

The current app uses page-state routing. Phase 51H-A changes no route. “Future redirect” means eligible only after canonical replacement and compatibility QA.

| Current key/surface | Target surface | Canonical target | Target container | Compatibility status | Future disposition |
| --- | --- | --- | --- | --- | --- |
| `dashboard` / Dashboard | Today | Yes | Page | Alias/current key retained | Rename or alias after QA; no immediate deletion. |
| `leads` / All Leads | Directory · People | No | Page | Compatibility only | Future redirect candidate, then remove only with approval. |
| `companies` / Companies | Directory · Companies | No | Page | Compatibility only | Future redirect candidate, then remove only with approval. |
| `profile` / Lead Profile | Person Context | No | Drawer/expanded overlay; full page for direct route | Compatibility route | Future adapter/redirect candidate. |
| `companyProfile` | Company Context | No | Drawer/expanded overlay; full page for direct route | Compatibility route | Future adapter/redirect candidate. |
| `automation` / Lead Intake | New BattleField / Intake | No | Expanded overlay/full-screen flow | Compatibility route | Future redirect candidate after intake parity. |
| `conversations` | BattleField Timeline | No | Inline cards/drawers inside exact BattleField | Compatibility route | Future exact-BattleField adapter, later removal only with approval. |
| `meetings` | BattleField meeting events/readiness | No | Inline cards plus detail/editor overlay | Compatibility route | Future exact-BattleField adapter. |
| `proposals` | BattleField Artifacts | No | Artifact Card plus expanded editor | Compatibility route | Future exact-BattleField adapter. |
| `battlefields` / Review surface | Review Center | Yes under new name | Page plus review drawers | Alias/compatibility | Re-label/adapter after QA; retain commands and authority. |
| `battlefieldWorkspace` | BattleField Workspace | Yes | Page with on-demand overlays | Keep canonical | Preserve exact-ID contract. |
| `settings` | Settings | Yes | Page | Keep canonical | Preserve. |
| `audit` / Audit & Data Quality | Review Center subview | No | Review Center page/detail overlay | Compatibility route | Future redirect candidate. |
| `emails` | BattleField communication / integration settings | No | Timeline or Settings depending intent | Compatibility route | Future adapter, then separately approved removal. |
| `logs` | Settings Integration Health | No | Settings subview | Compatibility route | Future alias/redirect candidate. |
| `archived` | Directory archive/nurture filter | No | Directory filtered view | Compatibility route | Future redirect candidate. |

### 15.1 Safe Deprecation Sequence

Every non-canonical route follows the same sequence:

- **Phase A:** remove it from primary navigation only after the target is ready;
- **Phase B:** provide a canonical replacement with equivalent safe capability;
- **Phase C:** run route, data, state-return, accessibility, and responsive compatibility QA;
- **Phase D:** optionally add an adapter or redirect;
- **Phase E:** remove only in a separately approved phase.

No architecture decision authorizes immediate deletion.

## 16. Digital Transformation Placement

Digital Transformation is contextual, not a top-level module:

- **Company Context:** reviewed Industry Classification, Company Transformation Map, and Company InoFit;
- **Opportunity/BattleField Context:** Commercial Strategy, selected Transformation Initiative, Opportunity InoFit, and Proposal provenance;
- **BattleField Timeline:** explicit review/generation cards, Proposal Artifact, Outreach thesis, and Decision Presentation.

Phase 51G-A/51G-B contracts remain authoritative. Current persistence and runtime availability must be stated from their reports; v3 placement does not imply all target intelligence is implemented.

## 17. AI Placement and Execution

AI lives primarily in the explicit BattleField Composer and confirmed contextual actions. There is no canonical AI Studio, AI Agents, or AI Workforce module. Agent/provider status appears only when it affects a concrete action, error, or review.

> No implicit AI execution.

AI may run only after an explicit user request, a user-confirmed workflow action, or a separately enabled, narrowly scoped, explicitly approved bounded automation. Page load, typing, field changes, mounting, opening overlays, viewing Timeline, and search never trigger AI. AI cannot silently send, mutate, finalize, or overwrite.

## 18. Visual System v3

The target identity is:

```text
Warm Minimal Glass
+ Widget Intelligence
+ Editorial Typography
+ Pastel Semantic Accents
```

It builds on Premium Monochrome Glass while superseding its target IA and page-level visual rules. The experience should feel modern, premium, light, calm, tactile, intelligent, spacious, and slightly playful—not like a dense enterprise administration console.

### 18.1 Directional 70 / 20 / 10 Balance

- **70% light foundation:** warm off-white, cream-white, pale neutral, and clean white form the dominant field.
- **20% ink/structure:** charcoal, black, and deep gray provide typography, selected states, navigation anchors, and key controls. This is visual weight, not literal fill area.
- **10% semantic pastel accents:** restrained washes, chips, icon containers, and small status/focus signals.

Final implementation must validate contrast against actual tokens; example colors are directional, not authorization to hard-code page-local hex values.

### 18.2 Semantic Color Roles

| Token family | Meaning | Use |
| --- | --- | --- |
| `accent.action` / Coral | Primary action and urgent attention | Primary CTA, small urgent marker; not entire cards. |
| `accent.intelligence` / Cyan | Intelligence, evidence, focus | Focus rings, evidence links, intelligence icon wash. |
| `accent.success` / Sage | Passed, ready, healthy | Quality success, confirmed readiness. |
| `accent.ai` / Lavender | AI-generated or synthesis | Generated provenance and explicit AI state, never authority. |
| `accent.review` / Sand | Review, uncertainty, warning | Review-needed wash/chip; not destructive error. |
| `accent.relationship` / Peach | Relationship/context | Warm account/person context emphasis. |
| `accent.danger` / muted rose | Error/destructive only | Blocked destructive controls and true failures. |

Color never carries meaning alone. Every state includes text, iconography, shape, or label. Pastels remain very light and localized; pages do not become colored blocks.

### 18.3 Token Architecture

```text
surface.base          warm page foundation
surface.elevated      opaque widget surface
surface.subtle        low-emphasis grouping
surface.glass         controlled transient glass
surface.selected      selected/focused surface

ink.primary           primary text and anchors
ink.secondary         supporting copy
ink.muted             metadata
ink.inverse           text on dark structural controls

accent.action         coral
accent.intelligence   cyan
accent.success        sage
accent.ai             lavender
accent.review         sand
accent.relationship   peach
accent.danger         muted rose

border.soft           low contrast separation
border.strong         structural boundary
border.focus          visible keyboard focus
shadow.soft           widget lift
shadow.float          selected/floating lift
shadow.overlay        overlay separation
```

Light theme is the v3 authority. Dark theme is deferred and must not be improvised page by page.

## 19. Glass Rules and Surface Hierarchy

Glass is reserved for Context Drawers, overlays, menus, floating composer/command surfaces, and selected temporary panels. Standard page widgets use mostly opaque elevated surfaces. Glass on every card is rejected.

Implementation guidance:

- backdrop blur: approximately 16–24px on capable desktop devices;
- glass surface opacity: approximately 0.84–0.94, adjusted for contrast and background complexity;
- border: one-pixel soft light/ink boundary that remains visible without blur;
- shadow: soft for floating panels, stronger only for modal separation;
- fallback: opaque `surface.elevated` when `backdrop-filter` is unavailable;
- reduce or disable transparency under reduced-transparency, high-contrast, constrained-device, or visually busy conditions;
- content contrast must meet WCAG 2.2 AA intent before aesthetic transparency.

Elevation levels:

| Level | Surface | Treatment |
| --- | --- | --- |
| 0 | Page foundation | No shadow; light warm field. |
| 1 | Standard widget | Opaque surface, soft border, minimal shadow. |
| 2 | Selected/floating widget | Stronger border or soft shadow; optional restrained glass. |
| 3 | Drawer/popover/sheet | Glass where safe, clear scrim and separation. |
| 4 | Modal/expanded overlay | Strongest scrim/elevation; focused task. |

## 20. Widget Intelligence

Widget size follows decision importance rather than equal grids:

| Class | Purpose |
| --- | --- |
| Hero decision widget | One most important Today decision or BattleField decision summary. |
| Wide action widget | Multi-field action with reason, due context, and CTA. |
| Standard context widget | Person, Company, Opportunity, evidence, or readiness section. |
| Compact status widget | Directory/Today status summary. |
| Inline card/chip | Timeline artifact, quality state, or contextual result. |
| Micro indicator | History due/needs-action/status marker. |

Layouts may be asymmetric. Repeated equal-size KPI grids and decorative charts are not part of the primary operating surfaces.

## 21. Typography and Iconography

Typography uses system-available, Persian-capable stacks; no font files are distributed. Semantic roles are:

- **Editorial display:** 32–44px responsive, strong but not oversized; sparse use on Today/Directory entry states.
- **Page heading:** 24–32px responsive.
- **Widget heading:** 16–20px.
- **Body:** 14–16px with comfortable line height.
- **Compact body/label:** 12–14px; never used to hide essential information.
- **Metadata:** 11–12px with sufficient contrast.
- **Numeric:** tabular figures, clear weight, size matched to meaning rather than vanity.

Persian uses the same semantic hierarchy with system Persian fallbacks and adequate line height. Mixed Persian/English content uses Unicode isolation and robust wrapping.

Icons use a consistent outlined family at 14, 16, 20, and 24px. Containers use semantic pastel washes only when the icon communicates state. Person avatars/initials and Company marks/logos appear when trustworthy; fallbacks are deterministic initials. Illustrations are limited to useful empty states. Relationship diagrams must explain actual structure and are not decoration.

## 22. Unified Overlay System

| Container | Desktop size/use | Mobile equivalent |
| --- | --- | --- |
| Popover | 280–360px; short menus/commands only | Bottom Sheet |
| Modal | 480–720px; confirmation or focused form | Bottom or Full-height Sheet by complexity |
| Right Drawer | 420–560px; routine context/detail | Full-height Sheet or Full-screen Context |
| Expanded Workspace Overlay | 720–1040px or bounded viewport; editing/intake/batch | Full-screen Overlay |

Every overlay has a consistent header with title, concise context, optional scoped actions, and one close control. It must trap focus, make background content inert, lock background scroll, close the topmost non-destructive layer with Escape, restore focus to the invoker, and manage internal scrolling without scroll leakage. Destructive actions use a focused strong-confirmation Modal and never close by accidental scrim click. Nested overlays should be avoided; a container should transition/expand when possible.

The current overlay primitive restores focus, listens for Escape, and locks body scroll, but does not yet implement a complete focus trap or inert background. Those are explicit later implementation requirements.

## 23. Context Drawer Visual Contract

The BattleField Context Drawer is a primary v3 expression:

- restrained translucent surface with opaque fallback;
- compact Lead/Company/Opportunity header;
- local sections or tabs for identity, intelligence, evidence, related BattleFields, artifacts, readiness, and data quality;
- hierarchical widgets instead of one card per field;
- semantic pastel highlights for intelligence, review, relationship, and readiness;
- optional sticky local navigation for long content;
- progressive expansion for P3/B3/InoFit/evidence;
- no raw JSON, raw Markdown, clipped reports, or giant text dumps.

## 24. Composer System

The Composer is a central primitive.

- **Resting:** compact 52–60px control, `+`, context-aware placeholder, and explicit submit.
- **Focused:** clear cyan focus boundary, expanded input, shortcuts/help available without clutter.
- **File attached:** typed file chip with remove/review state; attachment alone runs no AI.
- **Multi-file:** compact summary hands off to expanded intake overlay.
- **Command selected:** named command and required confirmation state are visible.
- **AI generating (future):** explicit cancelable state with provenance; no silent background generation.
- **Disabled:** reason text and no misleading active affordance.
- **Expanded editing:** opens the Artifact/Workspace Overlay while retaining chat context.

The Composer remains bottom-safe on mobile and grows to a bounded maximum rather than covering the Timeline. Phase 51H-A implements no AI.

## 25. Responsive Architecture

Directional breakpoints for later implementation:

- **Mobile:** below 768px;
- **Tablet:** 768–1199px;
- **Desktop:** 1200px and above.

These align conceptually with current 520/620/720/860/1024/1080 adaptations but should be consolidated during implementation rather than layered with more page-specific breakpoints.

Desktop uses History sidebar + primary surface + on-demand overlay. Tablet collapses the sidebar, reduces widget columns, and converts Drawers to overlay sheets. Mobile uses a History sheet, single-column Today/Directory, full-screen Entity Context, bottom-safe Composer, and no squeezed desktop dashboard.

Target sidebar widths are approximately 280–320px expanded and 68–76px collapsed. Composer content width is approximately 760–880px, 52–60px resting height, and roughly 180px bounded text expansion before handoff. Touch targets are practically at least 44px.

## 26. Density, Spacing, and Component Tokens

Density levels:

- **comfortable:** BattleField stream, deep context, artifact editing;
- **compact:** Directory results and Today queues;
- **micro:** metadata, History indicators, chips—never primary body copy.

Practical token constraints:

| Family | Scale/guidance |
| --- | --- |
| Spacing | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px |
| Radius | 8, 12, 16, 20, 24px and pill; controls smaller than containers |
| Widget padding | compact 12px; standard 16–20px; hero 24–32px |
| Borders | 1px soft/strong/focus semantic tokens |
| Shadows | none, soft, float, overlay; intensity follows elevation |
| Icon sizes | 14, 16, 20, 24px |
| Overlay widths | Popover 280–360; Drawer 420–560; Modal 480–720; Expanded 720–1040px |
| Sidebar | 280–320px expanded; 68–76px collapsed |

Do not shrink typography to solve density. Use progressive disclosure.

## 27. State Language

All major surfaces support `loading`, `partial`, `empty`, `stale`, `error`, `conflict`, and `blocked` patterns. Minor context failures use local inline states, not page-wide error banners. User-facing errors are sanitized and actionable; raw backend errors never appear.

Content Quality remains:

| State | Visual role |
| --- | --- |
| `passed` | Sage plus check icon and label |
| `warning` | Sand plus warning icon and issue count |
| `blocked` | Muted rose plus blocked icon and reason |
| `not_checked` | Neutral plus explicit “Not checked” label |

It is never reduced to a Boolean.

### 27.1 Empty States

- **No BattleFields:** explain exact identity requirements and offer New BattleField; no automatic generation.
- **Empty Today:** state that no current action requires attention; link to History/Directory.
- **No Directory result:** preserve query and suggest filter correction, not AI enrichment.
- **No Person intelligence / Company B3 / Transformation Map:** state “not available/not generated” and offer an explicit action only when implemented.
- **No Review issues:** confirm the reviewed queue is clear.
- **No intake drafts:** offer a new reviewed intake.

No empty state promises completion times or triggers AI automatically.

## 28. Accessibility, Direction, and Motion

The system targets WCAG 2.2 AA contrast, semantic landmarks/headings, visible keyboard focus, logical focus order, non-color status, 44px practical touch targets, screen-reader labels, and complete overlay focus management. Keyboard support includes `/` for deterministic search, Escape for the topmost safe overlay, standard Tab navigation, and documented Composer shortcuts that do not override text entry.

All layouts are direction-aware. Use logical CSS properties. Persian RTL must work across History, Today, Directory, BattleField, Composer, Entity Context, and overlays. Directional icons change only when their meaning is directional. Mixed-script names and identifiers wrap safely.

Motion is restrained: Drawer/Sheet transitions, selection movement, subtle expansion, hover, and focus feedback. No constant decorative motion, parallax, bouncing, or excessive springs. `prefers-reduced-motion` removes non-essential animation; reduced-transparency preferences receive opaque fallbacks.

## 29. Rejected Alternatives

- **Separate Leads and Companies primary navigation:** rejected because it preserves module-first behavior; Directory converges presentation without collapsing authority.
- **Merged Lead/Company persistence or generic entity table:** rejected because person and account authorities are distinct and established.
- **Reporting Dashboard as primary home:** rejected because it prioritizes observation over action.
- **Permanent top-level Lead Intake:** rejected because intake ends when an exact identity/BattleField is established.
- **Moving every Profile card into a Drawer:** rejected because it recreates dense dashboards and duplicate engagement work.
- **Digital Transformation top-level module:** rejected because its outputs are Company, Opportunity, and BattleField context.
- **AI Agents/AI Workforce top-level module:** rejected because AI is a contextual capability, not a product organization chart.
- **Permanent right-side context rail:** rejected because it reduces the primary chat/Timeline viewport and duplicates on-demand context.
- **Equal-card grids everywhere:** rejected because equal visual weight hides decision priority.
- **Saturated SaaS palette:** rejected because semantic meaning and calm hierarchy require restrained pastels.
- **Glass on every surface:** rejected because it harms readability, performance, and hierarchy.
- **Immediate legacy route deletion:** rejected because compatibility, bookmarks, exact context, and parity require staged QA.

## 30. Implementation Roadmap

No runtime work is authorized by this document. Recommended sequence:

1. **51H-A — Product IA & Visual System v3:** documentation complete.
2. **51H-B — Application Shell + Today + Directory Convergence:** B1 shell/navigation/search, B2 Today exact-BattleField read model/routing, and B3 Directory typed projection/UI are implemented.
3. **51H-C — Entity Context + Intake-in-BattleField Convergence:** C1 shared Person/Company Context and C2 New BattleField/intake overlay plus Composer `+` adapters are implemented.
4. **51G-BI — Digital Transformation Data Foundation Implementation.**
5. **51G-C — Transformation Intelligence.**
6. **51G-D — Explicit AI Composer.**
7. **51G-E — Proposal / Decision Presentation.**

51H-B and 51H-C must not become one giant frontend rewrite. Each subphase preserves current routes, exact identity, explicit execution, authority boundaries, responsive/accessibility checks, and compatibility evidence.

## 31. Implementation-State Boundary

Phase 51H-A changed documentation only. Phases 51H-B1 through 51H-B3 implement the bounded shell/navigation/search, canonical Today, and Unified Directory slices. Phase 51H-C1 implements typed, bounded, read-only shared Person and Company Context. Phase 51H-C2 implements canonical New BattleField intake and Composer launch adapters with exact identity and explicit local confirmation. Composer AI, Decision Presentation execution, Digital Transformation runtime, route deletion, and external execution remain unimplemented. BattleFields v3 remains target architecture except for capabilities explicitly proven by current source and quality reports.
