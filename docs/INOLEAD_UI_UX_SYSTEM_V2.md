# InoLead UI/UX System v2 — BattleFields

Status: approved target experience with Phase 51G-UI chat-first shell and navigation convergence implemented. AI generation, Decision Presentation execution, migrations, redirects, and remaining transition work are still deferred; existing compatibility routes remain active.

> **Phase 51H-A supersession notice:** `docs/INOLEAD_PRODUCT_IA_AND_VISUAL_SYSTEM_V3.md` supersedes this document for target product IA, canonical surfaces, navigation, Today, Directory, Entity Context, Intake placement, route transition, responsive overlay architecture, and visual tokens. This v2 document is preserved as historical/transition authority for the BattleField interaction foundation and Phase 51G-UI implementation context. No runtime route, component, or style changed merely because v3 was approved.

## 1. Premium Monochrome Glass Continuity

V2 builds on the existing Premium Monochrome Glass system. The visual base uses white, warm white, gray, charcoal, and black; glass surfaces use restrained transparency and clear contrast.

Coral is reserved for controlled primary or urgent action. Cyan is reserved for intelligence or focus. Very subtle semantic tints may support state recognition, but icons, borders, labels, typography, and status markers carry most differentiation. The product must not resemble a saturated, generic admin dashboard.

## 2. Chat-First BattleField Layout

The BattleField is a single operational workspace centered on agentic chat and the unified Timeline. It is not a support-chat panel attached to a CRM record and not a permanent three-column layout.

The main vertical structure is:

1. compact BattleField header;
2. scrollable chat and Timeline stream;
3. contextual composer and action controls;
4. overlays for expanded editing and the on-demand Context Drawer.

The conversation can contain native insight, artifact, action, meeting, proposal, coordination, and quality cards. Supporting detail appears only when relevant or requested.

## 3. 80% Primary Chat Workspace

Approximately 80% of the usable BattleField viewport is dedicated to chat and the Timeline. This is a directional layout proportion, not a fixed pixel rule.

The primary stream must remain readable at common desktop widths without a permanently visible right rail. When overlays open, the underlying conversation retains its position and context. On smaller screens, overlays become full-height sheets or full-screen views.

## 4. Compact Header

The compact header presents:

`Lead • Company • Opportunity • Stage • Next Action • Due Date`

Names and primary state are scannable; secondary metadata stays collapsed. Stage is an operational control only through a Suggested Stage workflow, never a casual dropdown that bypasses confirmation and logging.

Header actions include pin/unpin, open Context Drawer, copy a safe BattleField link or reference when supported, and access a concise overflow menu. The header remains sticky where space permits and avoids oversized hero treatment.

## 5. Context Drawer

The right-side Context Drawer is on demand and contains tabs or sections for:

- Lead;
- Company;
- Opportunity;
- Evidence;
- Intelligence details;
- Related BattleFields;
- Data quality.

Opening the drawer performs no AI call. It reads available state and displays deterministic loading, error, and empty states. Long Intelligence Source material remains secondary; the normal view favors the typed Decision Presentation Model and evidence links.

## 6. Unified Timeline

The Timeline is a single chronological stream. It visually distinguishes user and agent messages, communication channels, inbound replies, meetings, briefs, summaries, proposals, stage changes, CRM changes, Action Requests, due events, coordination warnings, and Content Quality results.

Differentiation uses:

- consistent event icons;
- concise type and channel labels;
- actor and timestamp typography;
- border and status-marker patterns;
- subtle neutral, Coral, Cyan, and semantic tints;
- expanded detail only on demand.

The current `communication_events` model is the intended additive source. The UI must not imply a second Timeline authority.

## 7. User Message and AI Response Patterns

User messages are compact, clearly attributed, and support references to evidence, events, artifacts, and proposed actions. Agent responses lead with a useful decision or answer and may include structured cards.

The agent must clearly distinguish facts, inference, recommendations, drafts, and requested mutations. Evidence-backed claims link to their source. Uncertainty is expressed through multi-factor confidence context rather than arbitrary certainty percentages.

No agent response executes a mutation silently. No AI runs on page load, mount, keystroke, drawer open, field change, or Timeline view. Loading begins only after an explicit request, confirmed workflow action, or separately enabled and explicitly approved bounded automation.

## 8. Editable Artifact Cards

An Editable Artifact Card shows artifact type, title, channel or format, version, creator, creation time, quality state, and review status. The body renders native text or structured blocks, never raw JSON or raw Markdown.

Primary controls are context-sensitive: Edit, Compare, Change tone, Change length, Change channel, Regenerate selected section, Review Quality, Prepare Send/Copy, and Version history. Generation and regeneration are explicit and create a new version.

Quality is represented as `passed`, `warning`, `blocked`, or `not_checked`, with issues, warnings, suggestions, blocked reasons, confidence, and override requirements accessible without reducing status to a Boolean.

## 9. Inline and Expanded Editing

Inline editing covers wording, one sentence, CTA, a name, date, number, or short paragraph. Saving creates a new version; cancel leaves the current version unchanged.

Expanded editing opens over the primary BattleField workspace for outreach, email, follow-up, meeting brief, meeting summary, proposal, scope, and commercial offer. Chat context remains available through a persistent reference, side peek, or quick return control. The editor supports version comparison and deliberate section regeneration.

Rollback never deletes history. It creates a new version based on the selected prior version.

## 10. Action Request Cards

Action Request Cards present the exact proposed local mutation, current value, proposed value, reason, source evidence when relevant, and effect. Standard controls are Confirm, Ignore, and Edit/Different.

They are used for phone, email, title, note, tag, owner, priority, due date, reversible local fields, and comparable CRM updates. A natural-language instruction becomes a proposal card before stored data changes.

Cards show execution state and a readable completion or failure result. Strong-confirmation operations use a more explicit review surface and never masquerade as a routine one-click update.

## 11. Suggested Stage Cards

A Suggested Stage Card shows current stage, proposed stage, reason, source signal, consequences, and controls to Confirm, Ignore, or choose a different stage.

Inference can create the suggestion but cannot perform the transition. A deterministic transition that is an announced consequence of the same confirmed action, such as confirmed Gmail send to `Sent`, may occur without a second prompt. Every completed transition creates a readable Timeline event with previous stage, new stage, actor, timestamp, source action, and reason.

Backward transitions and reopening `Won`, `Lost`, or `Nurture` require explicit user action.

## 12. Account Coordination Cards

Before outreach generation, an Account Coordination Card should summarize related Lead, active Opportunity, lifecycle stage, last relevant activity, next due action, overlap risk, recommendation, and any configured cooldown.

Controls let the user wait, proceed, choose another Lead, or record a reason for proceeding. The card advises; it does not hard-block. Relationship language must be evidence-backed and must not imply a partnership or prior discussion without verified history.

## 13. Meeting and Proposal Event Cards

Meeting cards show lifecycle event type, participants, schedule or held time, readiness, brief or summary status, next action, and explicit controls. Passing the scheduled time never marks a meeting held.

Proposal cards show artifact type, current version, lifecycle status, quality state, related Opportunity, last action, and next required review. Proposal creation, regeneration, export, external attachment, and send/share actions remain explicit and review-first.

Meeting Preparation and post-meeting readiness are subordinate tracks, not replacement lifecycle stages.

## 14. Channel-Specific Actions

- Gmail: `Review & Send`, then explicit confirmation with recipient, subject, body, and quality state visible.
- LinkedIn: `Copy for LinkedIn`, then optional manual `Mark as Sent`.
- WhatsApp: `Copy for WhatsApp`, then optional manual `Mark as Sent`.
- Resend: `Prepare Resend`, review the new version, then confirm the applicable send or copy workflow.

There is no auto-send. LinkedIn and WhatsApp remain copy-only. Gmail, Sheets, Calendar, Meet, Docs, Slides, and Drive mutations use the required explicit confirmation.

## 15. Operational Dashboard

The Dashboard is an action queue, not a reporting dashboard. It contains:

- Replies needing attention;
- Follow-ups due;
- Meetings requiring preparation;
- Proposals waiting for action;
- Stalled opportunities;
- High-potential opportunities;
- Data quality blockers.

Items state why they appear and open the corresponding BattleField with the relevant event or action focused. The page avoids decorative charts, vanity metrics, equal-size KPI grids, and undocumented ranking formulas.

## 16. Three-Zone Navigation

The target sidebar contains:

1. Fixed System area: Dashboard, Leads, Companies, BattleFields, Lead Intake, New BattleField.
2. Dynamic History area: pinned BattleFields, recent BattleFields, search, stage, due-state, and needs-action indicators.
3. Fixed bottom area: Settings and User Profile.

Meetings, Proposals, Emails, and Audit are not target top-level items. Meeting, proposal, and email work moves into BattleFields; Audit becomes Settings > Audit & Data Quality.

Current page-state routes and legacy pages remain active during transition. Later phases may adapt or redirect them only after compatibility is designed and verified.

## 17. BattleField History, Recent Items, Pinning, and Search

Pinned BattleFields appear before recent items in the History zone. Recent ordering uses actual activity timestamps. Each item shows a concise Lead and Opportunity identity plus stage, due-state, and needs-action indicators without turning the sidebar into a dense dashboard.

Search covers BattleField identity and safe indexed context. Search itself is deterministic and does not trigger AI. Empty search, no-result, loading, and error states are explicit. Keyboard navigation preserves visible focus and screen-reader labels.

## 18. Responsive Behavior

Desktop keeps the navigation, compact header, and dominant central stream. The Context Drawer overlays from the right. Expanded editors may use most of the viewport while preserving a clear route back to chat.

Tablet collapses secondary sidebar detail and uses overlay navigation where needed. Cards reduce nonessential metadata before reducing font size.

Mobile uses a single-column stream, compact sticky identity and composer controls, full-screen Context Drawer/editor sheets, and bottom-safe action placement. No horizontal three-column compression is allowed. Touch targets remain at least 44 by 44 CSS pixels where practicable.

## 19. Accessibility

The target experience meets WCAG 2.2 AA expectations for contrast, keyboard access, focus visibility, semantic structure, form labeling, error association, and non-color status communication.

Icons always have accessible names or accompanying text. Status is never conveyed by tint alone. Timeline events use semantic headings and grouped metadata. Live AI and mutation status uses restrained `aria-live` regions. Motion respects `prefers-reduced-motion`; animation is used only when it improves comprehension.

## 20. Keyboard Support

Required keyboard behaviors include:

- predictable Tab and Shift+Tab order;
- Escape to close the topmost non-destructive drawer, menu, or editor prompt;
- Enter to activate a focused control, without submitting multiline content unexpectedly;
- command focus for BattleField search and composer through documented shortcuts;
- arrow-key navigation inside tabs, menus, and listbox patterns;
- shortcuts disabled while typing in a text editor unless explicitly scoped;
- no keyboard shortcut may bypass confirmation.

Shortcut hints are discoverable and remappable where conflicts arise. RTL layout must not reverse chronological or semantic keyboard behavior incorrectly.

## 21. Loading, Error, Retry, and Empty States

Loading states use stable skeletons or concise progress indicators without inventing time estimates. AI states identify the requested operation and allow safe cancellation when supported. External mutation states distinguish preparing, awaiting confirmation, executing, completed, and failed.

Errors explain what did not happen, preserve user content, and offer a deliberate retry. Retry never duplicates an external mutation without confirming idempotency or requiring renewed confirmation.

The deterministic empty state states:

> No BattleField activity yet. Add context, record an event, or explicitly request enrichment when you are ready. Enrichment runs only when explicitly triggered.

It does not promise automatic generation, show a time estimate, start enrichment, or imply background drafting.

## 22. No Raw Markdown or JSON

Primary UI surfaces never show raw JSON, `[object Object]`, raw Markdown syntax, provider responses, or unrendered backend payloads. The Decision Presentation Model arrives through a typed backend contract and renders as native components.

`markdown_legacy` content is compatibility-only and must be safely parsed, sanitized, and rendered. Long source reports remain in secondary inspection views with evidence and provenance, not in the primary chat stream.

## 23. No Permanent Right-Side Context Column

BattleFields do not use a permanent right-side context column. Context appears through the compact header, the on-demand Context Drawer, or a structured card inserted into the Timeline when relevant.

This rule protects the chat-first 80% workspace, reduces visual competition, and keeps supporting detail intentional across desktop and responsive layouts.

## 24. No Decorative Charts or Generic Colorful Admin Styling

Do not introduce generic colorful dashboards, saturated event cards, equal-size KPI grids, decorative charts, report dumps, or ornamental motion. Small visual summaries, relationship bars, evidence maps, confidence indicators, compact diagrams, or restrained infographics are allowed only when they materially improve comprehension.

Visual hierarchy comes from spacing, typography, surfaces, borders, status markers, and controlled Coral/Cyan emphasis.

## 25. English-First UI with Future RTL Capability

V2 product copy is English-first. BattleField content language is explicit and may differ from interface language. Evidence retains original-language provenance.

Components use logical CSS properties, direction-aware icons, flexible text containers, localizable labels, and layouts that can mirror safely. Future RTL support remains preserved; changing direction or language does not trigger AI, regenerate content, or mutate a BattleField.
