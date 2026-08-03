# InoLead Overlay and Component Inventory

Status: interaction contract specification
Companion documents:

- `inolead_ui_rebuild_blueprint.md`
- `inolead_page_wireframe_inventory.md`

## 1. Overlay selection rules

Use a **modal** when the user must complete one focused transaction before returning to the page.

Use a **drawer** when the user is inspecting or editing detail while retaining page context.

Use an **inline card** when the issue directly blocks or qualifies a visible page action.

Use a **confirmation modal** only for:

- external mutation;
- send/export;
- overwrite/replacement;
- archive/delete/correction;
- guarded bulk/reprocessing action.

Do not use nested overlays. A child task replaces the current overlay while retaining an explicit back path.

## 2. Shared overlay shells

### 2.1 `ModalShell`

Required regions:

1. title and one-line purpose;
2. entity/target context;
3. focused body;
4. inline validation/error;
5. secondary cancel/back;
6. one primary completion action;
7. optional safety statement.

Behavior:

- focus enters first meaningful control;
- Escape closes only when not submitting and not dirty without warning;
- close restores focus to trigger;
- dirty close asks to discard unsaved changes;
- success either closes to the originating page or becomes a compact success state.

### 2.2 `DrawerShell`

Required regions:

1. title and source context;
2. sticky summary/status;
3. scrollable detail;
4. sticky action footer when actions exist.

Behavior:

- page context remains visible;
- width is bounded and never causes horizontal document overflow;
- supports loading, partial error, and empty detail states;
- full text is structured into labelled sections rather than markdown dumps.

### 2.3 `ConfirmationModal`

Required regions:

- exact action;
- exact target;
- what will change;
- what will not change;
- reversibility;
- confirmation control when risk is high;
- cancel as safe default.

## 3. Overlay inventory

### 3.1 Send Message modal

| Field | Definition |
| --- | --- |
| Trigger | Send/Prepare message from Lead Profile, Conversation, or queue. |
| Purpose | Review and complete an outbound message safely. |
| Required fields | Lead, channel, recipient/handle, subject when email, editable body, language, source draft status. |
| Context | Relationship state, last interaction, current recommendation, channel policy. |
| Actions | Save draft, run quality check, copy, proceed to Gmail confirmation, mark copied/sent manually where supported. |
| Success | Draft saved, copied, or send confirmed; timeline updates and next action is shown. |
| Cancellation | Retain existing stored draft; warn before discarding unsaved edits. |
| Safety | LinkedIn/WhatsApp copy-only; Gmail requires reviewed state and final confirmation. |

### 3.2 Improve / Rewrite modal

| Field | Definition |
| --- | --- |
| Trigger | Improve action on existing draft/content. |
| Purpose | Explicitly request and compare an AI-assisted revision. |
| Required fields | Original content, improvement goal, tone, language, constraints, optional user instruction. |
| Actions | Generate explicitly, compare, edit candidate, replace draft, cancel. |
| Success | Candidate replaces the draft only after user approval; original remains recoverable/versioned where supported. |
| Cancellation | Original remains unchanged. |
| Safety | No AI on open/keystroke; no silent overwrite; no automatic send. |

### 3.3 Capture Reply modal

| Field | Definition |
| --- | --- |
| Trigger | Capture reply from Conversation or Lead Profile. |
| Purpose | Record an inbound response and establish the next decision state. |
| Required fields | Lead, channel, received date/time, reply body. |
| Optional fields | Source/reference, attachment note, reply-to event. |
| Actions | Save reply, cancel. |
| Success | Inbound event appears in timeline; response-needed state becomes visible. |
| Cancellation | No event created; entered text is discarded only after dirty-state warning. |

### 3.4 Quality Review drawer

| Field | Definition |
| --- | --- |
| Trigger | Quality badge, blocked action, or explicit quality review. |
| Purpose | Explain deterministic/AI review findings and decide whether content may proceed. |
| Required content | Content preview, status, issues, warnings, blocked reasons, suggestions, checker, confidence. |
| Actions | Run deterministic check, explicitly request AI review, edit content, mark reviewed, confirm warning override where allowed. |
| Success | Updated quality state reflected in parent page. |
| Cancellation | Content and previous quality state remain unchanged. |
| Safety | Blocked content cannot send/export; warning override is recorded explicitly. |

### 3.5 Meeting Proposal modal

| Field | Definition |
| --- | --- |
| Trigger | Meeting recommendation from Lead, Conversation, or Meeting queue. |
| Purpose | Prepare a reviewed meeting invitation/proposal before scheduling. |
| Required fields | Lead, objective, proposed topic, duration, timezone, timing options, channel, editable proposal text. |
| Actions | Save proposal, copy, open Send Message, continue to Schedule after agreement. |
| Success | Meeting opportunity/proposal recorded; next step is visible. |
| Cancellation | No meeting or external event created. |

### 3.6 Schedule Meeting modal

| Field | Definition |
| --- | --- |
| Trigger | Schedule action after meeting agreement or manual scheduling. |
| Purpose | Review local meeting details and optionally create Calendar/Meet. |
| Required fields | Title, participants, date, time, timezone, duration. |
| Optional fields | Notes, agenda, Meet toggle when available. |
| Actions | Save local meeting, preview Calendar mutation, confirm Calendar/Meet creation, cancel. |
| Success | Local meeting saved; external IDs shown only after confirmed external creation. |
| Cancellation | No local/external mutation unless a prior save was explicitly completed. |
| Safety | Calendar/Meet mutation requires separate confirmation. |

### 3.7 Proposal Generation modal

| Field | Definition |
| --- | --- |
| Trigger | Generate artifact from Proposal, Lead, Company, or Meeting. |
| Purpose | Define a complete generation request before invoking AI. |
| Required fields | Target entity, artifact type, objective, language, tone, template style. |
| Optional fields | Meeting/source event, selected evidence, user notes, brand profile. |
| Actions | Generate explicitly, cancel. |
| Success | New artifact opens as editable draft in Proposal Workspace. |
| Cancellation | No artifact or external file created. |
| Safety | No generation on open; no Google file creation; generated output remains draft. |

### 3.8 Evidence Viewer drawer

| Field | Definition |
| --- | --- |
| Trigger | Evidence count, source chip, or reasoning detail. |
| Purpose | Inspect why a fact or recommendation is believed. |
| Required content | Source type, title, excerpt, observed/imported date, confidence, linked entity, limitation. |
| Actions | Open safe source link, copy excerpt, flag issue, close. |
| Success | Optional flag/annotation reflected in trust state. |
| Cancellation | Read-only inspection closes without mutation. |
| Safety | No raw metadata JSON; unsafe URLs are not rendered as executable actions. |

### 3.9 Full Intelligence drawer

| Field | Definition |
| --- | --- |
| Trigger | View Full Intelligence from Lead/Company. |
| Purpose | Review P3, B3, and InoFit details without expanding the primary page. |
| Required content | Scope selector/tab, structured sections, confidence, evidence limitations, generated date/status. |
| Actions | Edit/review where supported, regenerate explicitly, open evidence, close. |
| Success | Approved edits or explicit regenerated preview reflected in summary. |
| Cancellation | Existing intelligence remains unchanged. |
| Safety | Regeneration confirmation when replacing current content. |

### 3.10 Audit / Fix Issue drawer

| Field | Definition |
| --- | --- |
| Trigger | Audit finding, readiness issue, or quality warning. |
| Purpose | Explain the issue and route the user to the safest supported fix. |
| Required content | Issue, impact, entity, severity, detected date, evidence, fixability, recommended action. |
| Actions | Open entity/workspace, resolve, ignore, skip, reopen, preview supported reprocessing. |
| Success | Finding lifecycle/state updates and queue reflects it. |
| Cancellation | Finding remains unchanged. |
| Safety | No audit/AI on open; selected reprocessing requires preview and confirmation. |

### 3.11 Confirm Archive / Delete modal

| Field | Definition |
| --- | --- |
| Trigger | Entity More menu or corrective workflow. |
| Purpose | Prevent accidental destructive or relationship-breaking changes. |
| Required content | Entity name, action type, linked-record impact, reversibility, retained data. |
| Actions | Archive/remove/delete where supported, cancel. |
| Success | Return to list with status/undo where supported. |
| Cancellation | No mutation. |
| Safety | Archive is preferred; permanent delete must be explicitly distinguished. |

### 3.12 Manual Lead Entry modal

| Field | Definition |
| --- | --- |
| Trigger | Add Lead or Automation source choice. |
| Purpose | Create a local lead with enough source context for later review. |
| Required sections | Identity, company/role, contact, source/provenance. |
| Required fields | Name and source; additional requirements depend on accepted product policy. |
| Actions | Check duplicates, review match, save locally, cancel. |
| Success | Lead created and opened; intelligence workflow offered but not started. |
| Cancellation | No record created; dirty-state warning. |

### 3.13 Manual Company Entry modal

| Field | Definition |
| --- | --- |
| Trigger | Company match resolution or explicit account creation. |
| Purpose | Create an account only when no safe existing match exists. |
| Required fields | Company name and source. |
| Optional fields | Website, domain, country, city, industry, LinkedIn. |
| Actions | Check duplicates, create, cancel. |
| Success | Company created and optionally linked to current lead after explicit review. |
| Cancellation | No company or link created. |

### 3.14 Gmail Final Confirmation modal

| Field | Definition |
| --- | --- |
| Trigger | Send Message after reviewed email draft. |
| Purpose | Final confirmation of an external email mutation. |
| Required content | From identity, recipient, subject, complete body preview, quality status. |
| Required control | “I reviewed recipient, subject, and body” checkbox. |
| Actions | Confirm and send, cancel, return to edit/quality. |
| Success | Send result and event reference displayed; conversation updates. |
| Cancellation | Email is not sent; draft remains. |

### 3.15 PDF Batch Duplicate Review modal

| Field | Definition |
| --- | --- |
| Trigger | Batch processing finds possible duplicate lead/PDF. |
| Purpose | Prevent duplicate local records and allow explicit resolution. |
| Required content | Source file, extracted identity, existing candidates, match reason/confidence. |
| Actions | Link/update existing where supported, create separate, skip/delete duplicate intake copy, edit fields, cancel batch item. |
| Success | Resolution recorded and batch advances. |
| Cancellation | Item remains unresolved; no lead mutation. |

## 4. Manual form section system

### 4.1 Section anatomy

Each `ManualFormSection` contains:

- section title;
- one-sentence purpose;
- fields in a two-column desktop grid;
- inline field validation;
- optional source/provenance note;
- section completeness state.

### 4.2 Standard sections

| Section | Typical fields |
| --- | --- |
| Identity | Name, salutation, role/title |
| Company / relationship | Company, relationship role, match status |
| Contact | Email, phone, LinkedIn, preferred channel |
| Location | Country, city, timezone |
| Source | Source type, source URL/file, observed date, notes |
| Workflow | Priority, lifecycle stage, next action |

### 4.3 Validation behavior

- Validate format locally while typing, but never invoke AI.
- Duplicate checks run explicitly or on submit using deterministic lookup.
- Backend validation errors map to the relevant field/section.
- Failed save preserves all user input.
- No form auto-creates related entities without a reviewed match decision.

## 5. Reusable overlay subcomponents

| Component | Use |
| --- | --- |
| `OverlayEntityContext` | Shows lead/company/meeting/artifact target consistently. |
| `SafetyNotice` | Explains copy-only, confirmation, overwrite, or external mutation policy. |
| `QualityGateSummary` | Compact status and route to full quality drawer. |
| `EditablePreview` | Draft/content editor with original/candidate comparison. |
| `EvidencePicker` | Selects existing evidence without exposing raw records. |
| `ConfirmationChecklist` | Explicit human acknowledgements. |
| `SuccessSummary` | Completed action, reference, and next destination. |
| `DirtyStateGuard` | Prevents accidental loss of edits. |
| `AsyncActionState` | Running, retry, and safe failure without duplicate submission. |
| `ChannelPolicyBadge` | Gmail confirmation vs. LinkedIn/WhatsApp copy-only. |

## 6. Overlay implementation order

1. `ModalShell`, `DrawerShell`, focus restoration, dirty-state guard
2. Evidence Viewer drawer
3. Full Intelligence drawer
4. Quality Review drawer
5. Send Message modal
6. Improve / Rewrite modal
7. Capture Reply modal
8. Gmail Final Confirmation modal
9. Meeting Proposal modal
10. Schedule Meeting modal
11. Proposal Generation modal
12. Manual Lead/Company forms
13. Audit / Fix Issue drawer
14. Confirmation Archive/Delete modal
15. PDF Batch Duplicate Review modal

This sequence supports the recommended Lead Profile → Conversations → Meetings → Proposals → Automation vertical rollout.
