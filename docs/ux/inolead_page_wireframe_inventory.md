# InoLead Page Wireframe Inventory

Status: low-fidelity structural specification
Companion: `inolead_ui_rebuild_blueprint.md`

## 1. Shared desktop frame

Reference viewport: 1440×900.

```text
┌──────────────┬──────────────────────────────────────────────────────┐
│              │ Top Command Bar                                      │
│ Sidebar      ├──────────────────────────────────────────────────────┤
│ Navigation   │ Workspace Header / Entity Header                      │
│              ├──────────────────────────────────────────────────────┤
│              │                                                      │
│              │ 12-column Page Workspace                             │
│              │                                                      │
│              │                                                      │
└──────────────┴──────────────────────────────────────────────────────┘
```

Structural rules:

- Sidebar remains compact and stable.
- Top Command Bar contains global actions only.
- Page header height stays compact.
- Page workspace uses 12 fluid columns.
- Right rails must collapse below the main workspace before causing horizontal overflow.
- Details open above this frame in a drawer/modal rather than expanding primary cards indefinitely.

## 2. Dashboard

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: AI Revenue OS / freshness / decision count        │
├───────────────────┬─────────────────────────────────────────────────┤
│ Business Pulse 4  │ AI Decision Workspace 8                         │
├───────────────────────────────────────┬─────────────────────────────┤
│ Opportunity Intelligence Map 7        │ Decision Queue 5            │
├───────────────────────────────────────┼─────────────────────────────┤
│ Revenue Momentum 7                    │ AI Workforce 5              │
├─────────────────────────────────────────────────────────────────────┤
│ Trust & Evidence Center 12                                          │
└─────────────────────────────────────────────────────────────────────┘
```

### Component mapping

| Section | Component | Content/action |
| --- | --- | --- |
| Header | `WorkspaceHeader` | Local freshness, decisions needing user |
| Pulse | `PulseWidget` group | Meaningful live measures with explanation |
| Decision | `DecisionCard` | Situation, decision, reasons, risk, review CTA |
| Map | `OpportunityVisualizationWidget` | Select opportunity, open entity |
| Queue | `QueueCard` | Ranked human decisions |
| Momentum | `MomentumWidget` | Stage movement and bottleneck |
| Workforce | `AgentStatusWidget` | Active work and approval waiting |
| Trust | `TrustCard` | Evidence, quality, confidence, audit |

## 3. All Leads

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: All Leads / Add lead / Import                     │
├─────────────────────────────────────────────────────────────────────┤
│ Command Strip: Needs outreach | Needs response | Follow-up | Risk   │
├───────────────────────────────────────────────┬─────────────────────┤
│ Search + Filters + View controls              │ Selected preview    │
│ Lead list / table                             │ Decision summary    │
│ Lead list / table                             │ Next actions        │
│ Pagination / bounded selection                │ Trust / readiness   │
├───────────────────────────────────────────────┴─────────────────────┤
│ Bulk safety bar appears only when selection exists                  │
└─────────────────────────────────────────────────────────────────────┘
```

### Component mapping

- `WorkspaceHeader`
- `CommandStrip`
- `FilterBar`
- `TableListRow`
- `EntityPreviewRail`
- `DecisionCard` compact variant
- `ReadinessCard` compact variant
- `BulkSelectionBar`
- `EmptyState`

## 4. Companies

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: Companies / Add known lead                        │
├─────────────────────────────────────────────────────────────────────┤
│ Account Command Strip: Entry gaps | Active relationships | Risks    │
├───────────────────────────────────────────────┬─────────────────────┤
│ Search + segment filters                      │ Selected company    │
│ Company rows/cards                            │ Entry strategy      │
│ Company rows/cards                            │ Relationship cover  │
│ Company rows/cards                            │ Open profile CTA    │
└───────────────────────────────────────────────┴─────────────────────┘
```

### Component mapping

- `WorkspaceHeader`
- `CommandStrip`
- `CompanyListRow`
- `AccountReadinessSummary`
- `EntityPreviewRail`
- `IntelligenceSummaryCard`
- `RelationshipCoverage`

## 5. Lead Profile

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Entity Header: person / role / company / stage / priority / actions │
├─────────────────────────────────────────────────────────────────────┤
│ Command Strip: NOW / NEXT / LATER                                   │
├───────────────────────────────────────┬─────────────────────────────┤
│ Decision Card 8                       │ Readiness / Action Rail 4    │
├───────────────────┬───────────────────┬─────────────────────────────┤
│ Context 4         │ Intelligence 4    │ Outreach 4                  │
├─────────────────────────────────────────────────────────────────────┤
│ Trust: activity / evidence / confidence / audit                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Component mapping

| Section | Component | Expansion |
| --- | --- | --- |
| Identity | `EntityHeader` | More actions menu |
| Command | `CommandStrip` | Owning workspace |
| Decision | `DecisionCard` | Reasoning drawer |
| Readiness | `ReadinessCard` | Automation/Audit |
| Context | `ExecutiveContextCard` | Edit/manual data drawer |
| Intelligence | `IntelligenceSummaryCard` | Full Intelligence drawer |
| Outreach | `OutreachCard` | Send/Improve modal |
| Trust | `TrustCard` + `TimelineCard` summary | Evidence/Timeline drawers |

## 6. Company Profile

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Entity Header: logo / company / industry / relationship / actions   │
├─────────────────────────────────────────────────────────────────────┤
│ Account Command: recommended entry decision / next action           │
├───────────────────────────────────────┬─────────────────────────────┤
│ Entry Strategy / Decision 8           │ Readiness / Action Rail 4   │
├───────────────────┬───────────────────┬─────────────────────────────┤
│ Company Context 4 │ Intelligence 4    │ Relationship Coverage 4     │
├───────────────────────────────┬─────────────────────────────────────┤
│ Opportunities 6               │ Trust / Evidence 6                  │
└───────────────────────────────┴─────────────────────────────────────┘
```

### Component mapping

- `EntityHeader`
- `DecisionCard`
- `ReadinessCard`
- `ExecutiveContextCard`
- `IntelligenceSummaryCard`
- `RelationshipMapCard`
- `OpportunitySummaryCard`
- `TrustCard`
- `EvidenceCard`

## 7. Conversations

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: Conversations / queue state / capture reply       │
├───────────────────┬─────────────────────────────────┬───────────────┤
│ Conversation      │ Conversation Header             │ Lead Context  │
│ Queue 3           ├─────────────────────────────────┤ Rail 3        │
│                   │ Chat Timeline 6                 │               │
│                   │                                 │ Intelligence  │
│                   │                                 │ Relationship  │
│                   ├─────────────────────────────────┤ Quality       │
│                   │ Draft Composer / Command Bar    │ Actions       │
└───────────────────┴─────────────────────────────────┴───────────────┘
```

### Component mapping

- `QueueCard` / `ConversationQueueRow`
- `EntityHeader` compact
- `ChatTimeline`
- `DraftComposer`
- `CommandStrip`
- `ContextRail`
- `OutreachCard`
- `InlineWarningCard`
- `QualityStatus`

Narrow desktop behavior: context rail moves below chat; queue remains bounded and independently scrollable.

## 8. Meetings

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: Meetings / propose / schedule                     │
├───────────────────┬─────────────────────────────────┬───────────────┤
│ Meeting Queue 3   │ Meeting Command 6               │ Context 3     │
│                   ├─────────────────────────────────┤               │
│                   │ Schedule / Status               │ Participants  │
│                   │ Brief Readiness                 │ Evidence      │
│                   │ Agenda / Questions Preview      │ Lead/Company  │
│                   ├─────────────────────────────────┤               │
│                   │ Timeline / handoff actions      │               │
└───────────────────┴─────────────────────────────────┴───────────────┘
```

### Component mapping

- `MeetingQueueRow`
- `DecisionCard`
- `MeetingStatusCard`
- `ReadinessCard`
- `BriefPreviewCard`
- `TimelineCard`
- `ContextRail`
- `ActionRail`

## 9. Proposals

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: Proposals / Generate artifact                     │
├───────────────────┬─────────────────────────────────┬───────────────┤
│ Artifact Queue 3  │ Proposal Command 6              │ Review Rail 3 │
│                   ├─────────────────────────────────┤               │
│                   │ Structured Editor / Preview     │ Context       │
│                   │                                 │ Quality gate  │
│                   │                                 │ Versions      │
│                   ├─────────────────────────────────┤ Export state  │
│                   │ Section navigation / save       │               │
└───────────────────┴─────────────────────────────────┴───────────────┘
```

### Component mapping

- `ArtifactQueueRow`
- `DecisionCard`
- `StructuredEditor`
- `ContextSummaryCard`
- `QualityReviewCard`
- `VersionStatusCard`
- `ActionRail`
- `InlineWarningCard`

## 10. Lead Automation

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: Lead Automation / resume drafts                   │
├─────────────────────────────────────────────────────────────────────┤
│ Source Intake: PDF batch | Manual entry | Existing lead             │
├─────────────────────────────────────────────────────────────────────┤
│ Workflow Stepper: Source → Identity → Match → P3 → B3 → Fit → Draft │
├───────────────────────────────────────────────┬─────────────────────┤
│ Current Stage Workspace 8                     │ Run Summary 4       │
│ Review fields / intelligence / draft          │ Completed stages    │
│ Explicit generate or save action              │ Warnings            │
│                                               │ Next action         │
├───────────────────────────────────────────────┴─────────────────────┤
│ Evidence / quality / save status                                   │
└─────────────────────────────────────────────────────────────────────┘
```

### Component mapping

- `SourceIntakeCard`
- `WorkflowStepper`
- `ManualFormSection`
- `CompanyMatchCard`
- `IntelligenceSummaryCard`
- `OutreachCard`
- `QualityReviewCard`
- `RunSummaryRail`
- `EvidenceCard`

## 11. Settings

### Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Workspace Header: Integration Health / refresh local status         │
├─────────────────────────────────────────────────────────────────────┤
│ System Status Strip: local DB / AI routing / Google / warnings      │
├───────────────────────────────────────┬─────────────────────────────┤
│ AI Orchestrator 7                     │ Recent Errors 5             │
├───────────────────┬───────────────────┬─────────────────────────────┤
│ Gmail 4           │ Calendar/Meet 4   │ Google services 4           │
├───────────────────────────────────────┬─────────────────────────────┤
│ Local Data Safety 7                   │ Sheets Legacy 5             │
├─────────────────────────────────────────────────────────────────────┤
│ Developer Diagnostics / safe collapsible detail                    │
└─────────────────────────────────────────────────────────────────────┘
```

### Component mapping

- `WorkspaceHeader`
- `SystemStatusStrip`
- `IntegrationHealthCard`
- `ProviderRouteCard`
- `InlineWarningCard`
- `RecentErrorList`
- `DataSafetyCard`
- `LegacyIntegrationCard`
- `DiagnosticDisclosure`

## 12. Overlay placement map

| Page | Primary overlays |
| --- | --- |
| Dashboard | Decision reasoning drawer, evidence drawer |
| All Leads | Manual lead modal, filters drawer, send/improve modal, confirm archive |
| Companies | Contact discovery drawer, manual company/lead modal |
| Lead Profile | Send message, improve/rewrite, evidence, intelligence, quality, audit/fix, confirm archive |
| Company Profile | Full intelligence, evidence, contact discovery, audit/fix, confirm archive |
| Conversations | Capture reply, response/follow-up editor, quality drawer, Gmail confirmation, correction confirmation |
| Meetings | Proposal modal, schedule modal, brief drawer/editor, Calendar/Meet confirmation |
| Proposals | Generation modal, quality drawer, export/Google confirmation |
| Lead Automation | Existing lead picker, PDF duplicate review, manual entry, company match, intelligence detail, warning override |
| Settings | Integration test result, connect/disconnect confirmation, safe diagnostics drawer |

## 13. Responsive structural behavior

| Width class | Structural behavior |
| --- | --- |
| ≥ 1280px | Full 12-column workspace and compact rails. |
| 1024–1279px | Two-zone layouts; contextual rail moves below primary workspace where needed. |
| 768–1023px | Single main column with bounded queue above content; overlays remain full-height drawers. |
| < 768px | Supported fallback only, not the design target; no desktop rail remains beside content. |

At every width:

- no horizontal document scrolling;
- tables switch to structured rows before columns become unreadable;
- actions wrap by priority;
- no fixed content width wider than its grid cell.
