# InoLead UI Rebuild Blueprint

Status: UX architecture baseline

Target: desktop-first, 1440px
Phase boundary: documentation and low-fidelity structure only

## 1. Purpose

This blueprint defines the UX architecture for rebuilding InoLead from scratch without inheriting the current page composition or styling.

The product interaction model is:

> AI understanding → recommendation → decision → human action

The UI is not a reporting dashboard, document reader, or generic CRM. It is a compact operating workspace that helps the user answer:

1. What needs attention?
2. Why does it matter?
3. What should I do next?

This phase does not change backend contracts, implement polished screens, or authorize automatic actions.

## 2. Product-wide UX contract

### 2.1 Decision hierarchy

Every business page uses the same hierarchy:

1. **Identity / scope** — what entity or queue is being worked on?
2. **Attention** — what has changed or needs a decision?
3. **Recommendation** — what does the system recommend?
4. **Reason / trust** — why is that recommendation credible?
5. **Human action** — what explicit action can the user review and take?
6. **Progressive detail** — where can the user inspect evidence, full intelligence, or history?

### 2.2 Page density

- Primary workspace width: fluid inside the application shell.
- Reference viewport: 1440×900.
- Layout: 12-column grid using `minmax(0, 1fr)`.
- Every grid child must support `min-width: 0`.
- Primary decision and next action must be visible without horizontal scrolling.
- One screen is preferred; a short vertical continuation is acceptable for history or evidence.
- Long text is clamped in-page and opened in a drawer for full review.
- No page-level marketing hero.
- No repeated cards for the same concept.

### 2.3 Action safety

- AI never runs on page load or keystroke.
- AI generation is always explicitly requested.
- Generated output is previewed before save, copy, export, or send.
- No silent overwrite; replacement requires a visible comparison or confirmation.
- LinkedIn and WhatsApp remain copy/manual-only.
- Gmail send requires reviewed content and final confirmation.
- Calendar, Meet, Drive, Docs, and Slides mutations require explicit confirmation.
- Delete/archive/correction actions state their exact scope and consequence.

### 2.4 Progressive disclosure rules

| Information | Default location | Expanded location |
| --- | --- | --- |
| Current decision | Page | Reasoning drawer |
| Current intelligence angle | Page | Full intelligence drawer |
| Draft preview | Page or modal summary | Message review modal |
| Evidence count/confidence | Page | Evidence viewer drawer |
| Latest activity | Page | Full timeline drawer/view |
| Quality status | Inline | Quality review drawer |
| Audit issue summary | Inline/queue | Audit/fix drawer |
| Raw source content | Never on primary page | Sanitized evidence view |

## 3. Information architecture

### 3.1 Primary navigation

1. Dashboard
2. All Leads
3. Companies
4. Conversations
5. Meetings
6. Proposals
7. Lead Automation
8. Settings

Entity pages are contextual destinations:

- Lead Profile
- Company Profile

System destinations available through context or Settings:

- Audit Action Center
- Sync / diagnostic logs

### 3.2 Global shell

The shell has three stable zones:

- **Sidebar navigation:** product identity, main modules, system status.
- **Top command bar:** page title, global search, command palette, notifications, language.
- **Workspace canvas:** page-specific identity, command, widgets, and overlays.

The shell does not duplicate page-level CTAs. Global search finds entities; page headers perform entity actions.

## 4. Page inventory

### 4.1 Dashboard

| Field | Definition |
| --- | --- |
| Purpose | Prioritize revenue decisions across the local CRM. |
| Primary question | Which decision needs me now, why, and where should I act? |
| Primary CTA | Open the highest-priority decision in its owning workspace. |
| Secondary CTA | Review the decision queue or open reasoning/evidence. |
| Required widgets | Business Pulse, AI Decision Workspace, Decision Queue, Opportunity Map, Revenue Momentum, AI Workforce, Trust Center. |
| Empty state | “No urgent decisions”; show system readiness and suggested maintenance actions. |
| Loading state | Stable wireframe skeleton preserving final grid. |
| Error state | Explain which local data could not load; retry and open diagnostics. |

### 4.2 All Leads

| Field | Definition |
| --- | --- |
| Purpose | Triage, find, and act on leads at scale without losing entity context. |
| Primary question | Which leads deserve attention and what is the next action for each? |
| Primary CTA | Open selected Lead Profile. |
| Secondary CTA | Start reviewed outreach, open conversation, or add/manual-import a lead. |
| Required widgets | Queue summary strip, filter/search controls, compact lead list, selected-lead preview rail, bulk-selection safety bar. |
| Empty state | No leads for current filter; clear filters or add/import a lead. |
| Loading state | Row skeletons with fixed columns and preview-rail placeholder. |
| Error state | Preserve filters; show retry without clearing selection. |

### 4.3 Companies

| Field | Definition |
| --- | --- |
| Purpose | Prioritize accounts and entry paths. |
| Primary question | Which company matters, and what is the safest entry strategy? |
| Primary CTA | Open Company Profile. |
| Secondary CTA | Find contacts or add a known lead. |
| Required widgets | Account queue strip, company list/grid, relationship coverage, intelligence/readiness summary, selected-company preview. |
| Empty state | No companies or no match for filter; offer add lead/manual company route. |
| Loading state | Stable account rows and preview placeholder. |
| Error state | Retry while retaining search/filter state. |

### 4.4 Lead Profile

| Field | Definition |
| --- | --- |
| Purpose | Turn lead context into one reviewed sales decision and action. |
| Primary question | What should I do with this person now? |
| Primary CTA | Review and execute the recommended action. |
| Secondary CTA | Open conversation, propose meeting, or inspect intelligence/evidence. |
| Required widgets | Entity Header, Command Strip, Decision Card, Executive Context, Intelligence Summary, Outreach Card, Readiness Card, Trust/Activity summary. |
| Empty state | Entity not found; return to All Leads. Missing intelligence is an inline actionable state, not an empty page. |
| Loading state | Preserve header/command/widget geometry. |
| Error state | Identify failed section; allow partial page when safe. |

### 4.5 Company Profile

| Field | Definition |
| --- | --- |
| Purpose | Choose an account entry strategy and coordinate related leads. |
| Primary question | How should we enter or expand this account? |
| Primary CTA | Open the recommended account action. |
| Secondary CTA | Find contacts, review B3/InoFit, or open a related lead. |
| Required widgets | Entity Header, Account Command, Company Context, Intelligence Summary, Relationship/Contact Map, Opportunity Summary, Trust/Evidence. |
| Empty state | Company not found; return to Companies. Missing B3/InoFit becomes readiness actions. |
| Loading state | Header plus three-zone workspace skeleton. |
| Error state | Partial account view with per-widget retry where possible. |

### 4.6 Conversations

| Field | Definition |
| --- | --- |
| Purpose | Review communication history and prepare the next channel-safe response. |
| Primary question | Which conversation needs a response, and what should the reviewed response be? |
| Primary CTA | Review the current draft or generate a requested draft. |
| Secondary CTA | Capture reply, schedule meeting, create follow-up, or open lead. |
| Required widgets | Conversation Queue, Conversation Header, Chat Timeline, Draft Composer/Preview, Command Bar, Context Rail, Quality State. |
| Empty state | No conversations; select a lead or create first outreach. |
| Loading state | Queue, chat, and context rail skeletons independently. |
| Error state | Preserve draft text locally; retry failed operation without losing content. |

### 4.7 Meetings

| Field | Definition |
| --- | --- |
| Purpose | Convert active conversations into confirmed, prepared meetings. |
| Primary question | Which meeting needs scheduling, preparation, or follow-up? |
| Primary CTA | Open the current meeting action: propose, schedule, prepare brief, or review follow-up. |
| Secondary CTA | Open lead/conversation or proposal handoff. |
| Required widgets | Meeting Queue, Meeting Command, Schedule/Status Summary, Brief Readiness, Participant Context, Agenda/Questions Preview, Trust/Timeline. |
| Empty state | No meeting opportunities; open Conversations. |
| Loading state | Queue and detail zones load independently. |
| Error state | Keep local form state and identify whether Calendar or local data failed. |

### 4.8 Proposals

| Field | Definition |
| --- | --- |
| Purpose | Generate, review, approve, and export sales artifacts safely. |
| Primary question | Which artifact needs creation or review before external use? |
| Primary CTA | Review or continue the selected proposal/artifact. |
| Secondary CTA | Generate explicitly, run quality review, copy, or export. |
| Required widgets | Artifact Queue, Proposal Command, Structured Editor/Preview, Context Summary, Version/Review State, Quality Gate, Export Actions. |
| Empty state | No artifacts; open generation request modal with explicit target selection. |
| Loading state | Queue plus editor-frame skeleton. |
| Error state | Preserve unsaved edits; allow retry or local copy. |

### 4.9 Lead Automation

| Field | Definition |
| --- | --- |
| Purpose | Create or enrich leads through a resumable, review-first intelligence workflow. |
| Primary question | What input is available, what has AI produced, and what still needs approval? |
| Primary CTA | Continue the next explicit workflow stage. |
| Secondary CTA | Save draft, resume existing run, inspect evidence, or cancel run. |
| Required widgets | Source Intake, Run/Lead Selector, Workflow Stepper, Identity Review, Company Match, P3/B3/InoFit previews, Outreach Preview, Quality Gate, Save Summary. |
| Empty state | Start with PDF batch, manual entry, or existing lead. |
| Loading state | Stage-specific progress; never imply that later stages are running. |
| Error state | Preserve completed stages and draft run; retry only failed stage. |

### 4.10 Settings

| Field | Definition |
| --- | --- |
| Purpose | Understand system health and explicitly test/configure integrations without exposing secrets. |
| Primary question | What is connected, what is unhealthy, and what safe action fixes it? |
| Primary CTA | Test or repair the selected integration explicitly. |
| Secondary CTA | Open Audit, logs, data safety, or legacy Sheets controls. |
| Required widgets | System Status, AI Orchestrator, Google Integration Health, Gmail Policy, Calendar/Meet, Sheets Legacy, Local Data Safety, Recent Errors, Developer Diagnostics. |
| Empty state | No configured provider/integration; show safe setup guidance. |
| Loading state | Local configuration status first; no provider call automatically. |
| Error state | Safe summary only; raw technical detail remains collapsed and sanitized. |

## 5. Shared component inventory

### 5.1 Foundation

| Component | Responsibility | Required states |
| --- | --- | --- |
| `AppShell` | Stable application frame and responsive workspace boundary. | default, compact-width |
| `SidebarNav` | Primary/system navigation and local system state. | default, active, attention, collapsed |
| `TopCommandBar` | Global search, command, notifications, language. | idle, search-open, command-open |
| `WorkspaceHeader` | Page title, scope, freshness, primary page actions. | ready, partial, stale |
| `EntityHeader` | Avatar/logo, identity, role/company, lifecycle, quick actions. | complete, missing-data, archived |
| `StatusChip` | Compact status semantics without being the only color signal. | neutral, success, warning, critical, blocked |

### 5.2 Decision and action

| Component | Responsibility | Required states |
| --- | --- | --- |
| `DecisionCard` | Situation, recommendation, reasons, risk, confidence, action. | ready, needs-review, blocked, no-decision |
| `CommandStrip` | Now / next / later actions with one primary action. | actionable, waiting, blocked |
| `ActionRail` | Contextual actions that remain visible without duplicating content. | normal, confirmation-required |
| `ReadinessCard` | Missing prerequisites and exact route to complete them. | ready, partial, blocked |
| `QueueCard` | Ranked actionable items, never generic counts alone. | items, all-clear, filtered-empty |
| `InlineWarningCard` | Quality, policy, stale data, or relationship warning. | information, warning, blocked |
| `ConfirmationModal` | Explicit irreversible or external mutation approval. | initial, confirming, submitting, failed |

### 5.3 Intelligence and trust

| Component | Responsibility | Required states |
| --- | --- | --- |
| `IntelligenceSummaryCard` | Current angle, opportunity, risk, evidence, confidence. | ready, missing, stale |
| `EvidenceCard` | Source count/types and credibility summary. | linked, limited, none |
| `TrustCard` | Confidence, quality review, audit, limitations. | trusted, review-needed, blocked |
| `TimelineCard` | Latest meaningful events, with full history in drawer. | events, empty |
| `OpportunityVisualizationWidget` | Decision-support visualization with accessible list fallback. | populated, sparse, no-valued-data |
| `PulseWidget` | Compact live operational measure with meaning and action. | healthy, attention, critical |

### 5.4 Execution

| Component | Responsibility | Required states |
| --- | --- | --- |
| `OutreachCard` | Channel, draft status, short preview, review/copy/send route. | no-draft, draft, warning, reviewed |
| `TableListRow` | Entity identity, issue/state, next action, keyboard focus. | normal, selected, disabled, attention |
| `ManualFormSection` | Grouped fields with validation and source attribution. | pristine, invalid, valid, saving |
| `DrawerShell` | Progressive detail, evidence, quality, audit, intelligence. | open, loading, error, dirty |
| `ModalShell` | Focused creation/review/confirmation workflow. | open, validating, submitting, success |
| `EmptyState` | Explains why the space is empty and offers one safe next step. | true-empty, filtered-empty, permission-blocked |

## 6. Component composition rules

1. A page may have only one primary `DecisionCard`.
2. Counts without meaning and action are not standalone widgets.
3. `DecisionCard`, `ReadinessCard`, and `TrustCard` must not repeat the same issue.
4. `ActionRail` contains verbs; it does not contain long content.
5. `IntelligenceSummaryCard` never renders full P3/B3/InoFit simultaneously.
6. `TimelineCard` shows at most five meaningful events.
7. `QueueCard` shows a bounded list and opens the full destination.
8. A drawer may be deep but must keep its parent page context visible.
9. A modal must complete one focused task and return the user to the originating context.
10. Destructive or external actions never share a primary button style with safe local review actions.

## 7. Interaction flows

### 7.1 Outbound outreach

1. User opens Lead Profile or Conversation.
2. Readiness verifies identity, company, channel, intelligence, and relationship risk.
3. User selects **Prepare message**.
4. Existing draft opens, or user explicitly requests generation.
5. Generated draft appears editable in the Send Message modal.
6. User runs/reviews quality state.
7. Channel branch:
   - LinkedIn/WhatsApp: copy-only and optionally mark copied/sent manually.
   - Gmail: reviewed draft → final recipient/subject/body confirmation → explicit send.
8. Success records the event and returns to the conversation.

### 7.2 Reply captured

1. User selects **Capture reply**.
2. Reply modal collects channel, received time, body, and optional source note.
3. Duplicate/empty validation runs deterministically.
4. User saves.
5. Conversation timeline adds inbound bubble.
6. Decision state becomes **Response needed**.
7. Suggested response is generated only if explicitly requested.

### 7.3 Follow-up by email

1. Due follow-up opens the related Conversation.
2. User reviews previous messages and relationship risk.
3. User opens Follow-up modal and chooses Email.
4. Existing draft is loaded or explicit generation is requested.
5. User edits and runs quality review.
6. Gmail confirmation presents recipient, subject, and body.
7. User checks final confirmation and sends.
8. Success updates conversation and next follow-up state.

### 7.4 WhatsApp follow-up suggestion

1. User opens Follow-up modal and chooses WhatsApp.
2. System shows channel policy: copy/manual-only.
3. Existing suggestion appears or user explicitly requests generation.
4. User edits, reviews warnings, and copies.
5. User may explicitly mark as copied/sent; no automatic delivery occurs.

### 7.5 Meeting conversion

1. A positive reply or decision card recommends a meeting.
2. User opens Meeting Proposal modal.
3. User reviews objective, participants, timing suggestion, and message.
4. Proposal is saved locally or copied/sent through the appropriate reviewed channel.
5. After agreement, user opens Schedule Meeting modal.
6. Local schedule is reviewed.
7. Calendar/Meet creation requires separate explicit confirmation.
8. Success opens Meeting Workspace with preparation status.

### 7.6 Meeting preparation

1. Meeting Queue highlights **Brief needed**.
2. User opens selected meeting.
3. Existing context/evidence is summarized.
4. User explicitly requests brief generation.
5. Brief opens editable with agenda, questions, risks, and desired outcome.
6. Quality/review state is recorded.
7. User marks brief reviewed.
8. Meeting remains ready without external mutation.

### 7.7 Proposal generation

1. User starts from Lead, Company, Meeting, or Proposals.
2. Generation modal requires target, artifact type, objective, language, tone, and available evidence.
3. User confirms generation request.
4. Result opens in structured editor as a draft.
5. User edits sections and runs quality review.
6. User marks reviewed.
7. Copy/export is enabled; Google file creation requires a separate confirmation.

### 7.8 Audit / fix issue

1. User explicitly runs deterministic audit or opens an existing finding.
2. Finding drawer shows issue, impact, entity, evidence, and fixability.
3. User chooses open destination, resolve manually, ignore, skip, reopen, or selected reprocessing preview.
4. Selected reprocessing shows eligible/ineligible items and expected changes.
5. Confirmation is required before job creation/run.
6. No AI or source overwrite occurs from merely opening Audit.

### 7.9 Manual lead entry

1. User chooses **Add lead manually** from All Leads or Automation.
2. Form is divided into Identity, Company/Role, Contact, Source, and Initial workflow sections.
3. Duplicate check runs before save.
4. User reviews possible lead/company matches.
5. User selects link existing, create new, or leave unassigned.
6. Save creates local CRM data only.
7. User chooses whether to start intelligence workflow; it does not start automatically.

### 7.10 Lead / company delete

1. User selects Remove/Archive from the entity action menu.
2. Confirmation explains affected entity, linked records, and whether the operation is archive, unlink, or delete.
3. Default preference is reversible archive where supported.
4. User must type/confirm only for truly destructive supported operations.
5. Cancellation closes without mutation.
6. Success returns to the owning list with undo/reopen where supported.

## 8. State system

Every page and overlay uses these shared semantic states:

- `loading`: data is being read; no action is implied.
- `empty`: no source data exists.
- `filtered-empty`: data exists but current filters return none.
- `ready`: reviewed or sufficiently complete for the next explicit action.
- `needs-review`: user judgment is required.
- `blocked`: safety/quality prerequisite prevents the action.
- `stale`: data may be outdated but remains inspectable.
- `running`: an explicitly started operation is in progress.
- `success`: action completed and next destination is clear.
- `error`: operation failed without discarding user input.

Loading, error, and empty states occupy the same structural region as their ready state to prevent layout jumps.

## 9. Accessibility and keyboard requirements

- Full keyboard path through sidebar, command bar, queues, workspace, and overlays.
- Visible focus state independent of color.
- Modal focus trap and focus restoration to trigger.
- Drawer receives focus without hiding the page context from assistive technology.
- Status always includes text, not color alone.
- Visualization has an equivalent list/table representation.
- Icon-only actions require accessible labels and tooltips.
- Dynamic success/error messages use appropriate live regions.
- Reduced-motion mode removes nonessential animation.

## 10. Build sequence

### Phase A — Foundation contracts

1. Define tokens and semantic state names.
2. Build `AppShell`, `SidebarNav`, and `TopCommandBar`.
3. Build `WorkspaceHeader`, `EntityHeader`, layout grid, and responsive boundaries.
4. Build `ModalShell`, `DrawerShell`, focus management, and dirty-state protection.
5. Build status, button, field, empty/loading/error primitives.

### Phase B — Decision system

1. `DecisionCard`
2. `CommandStrip`
3. `ReadinessCard`
4. `TrustCard`
5. `QueueCard`
6. `InlineWarningCard`
7. `ActionRail`

### Phase C — First vertical slice

Implement **Lead Profile first**, with:

1. Entity Header
2. Decision Card
3. Context/Intelligence/Outreach widgets
4. Trust summary
5. Evidence and Full Intelligence drawers
6. Send Message and Improve/Rewrite modals

This page exercises identity, intelligence, decision, outreach, evidence, quality, and safe action patterns needed elsewhere.

### Phase D — Execution workspaces

1. Conversations
2. Meetings
3. Proposals
4. Lead Automation

Overlay order:

1. Capture Reply
2. Quality Review
3. Meeting Proposal
4. Schedule Meeting
5. Proposal Generation
6. Manual Entry
7. Confirmation/Delete

### Phase E — Portfolio and system pages

1. All Leads
2. Companies
3. Company Profile
4. Dashboard
5. Settings
6. Audit surface alignment

Dashboard is intentionally later: it should compose stable decision, queue, trust, and visualization components rather than invent a separate design system.

## 11. Definition of ready for implementation

Implementation can begin when:

- page responsibilities and owning actions are accepted;
- the five shell/overlay contracts are accepted;
- the Lead Profile wireframe is accepted;
- the decision vs. readiness vs. trust boundaries are accepted;
- unresolved choices below are decided or explicitly deferred.

## 12. Unresolved UX decisions

1. Should Persian/English switching be global-only, or may generated content language differ per workspace?
2. Should Company Profile show opportunities or relationships as its second-priority widget?
3. Is the default lead removal action archive-only, or is permanent delete supported for manually created, unlinked records?
4. Should Gmail confirmation be a modal over Conversations or a dedicated final step within the Send Message modal?
5. Should Audit remain a hidden/system destination or become a primary sidebar item when open findings exceed a threshold?
6. Should Dashboard Opportunity Map use monetary value only, or allow a clearly labelled priority proxy when estimated value is missing?
7. Which fields are mandatory for manual company creation beyond name and source?

These decisions do not block foundation work, but they must be resolved before the affected workflow is implemented.
