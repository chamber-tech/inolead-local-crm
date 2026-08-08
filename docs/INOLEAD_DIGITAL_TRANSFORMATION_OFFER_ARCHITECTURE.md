# InoLead Digital Transformation Offer Architecture

Status: approved Phase 51G-A target architecture, refined by the Phase 51G-B persistence and typed contract in `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md`. Neither document proves runtime implementation; Phase 51G-B introduces no schema, route, prompt, AI, UI, data, or external-service behavior.

## 1. Purpose and Scope

This specification defines how InoLead should prepare commercial intelligence for a Direct Customer before a later implementation changes proposal or outreach generation.

The locked Direct Customer sequence is:

```text
Reviewed commercial relationship
  → Industry classification
  → Versioned Industry Digital Transformation Playbook
  → Company B3 and source evidence
  → Company Transformation Map
  → reviewed Transformation Initiatives
  → explicit promotion to an existing Opportunity record
  → Opportunity InoFit
  → Transformation Proposal Artifact draft
  → Lead Entry InoFit
  → one Outreach Thesis
  → channel-specific Outreach Draft
  → communication_events history
```

The Proposal is upstream of Outreach. Outreach may compress one approved transformation thesis from a draft Proposal; it may not independently invent, broaden, or replace the offer.

Phase 51G-A is documentation-only. It creates no runtime catalog, table, migration, prompt, route, UI, generated content, Opportunity, Artifact, Communication Event, or external mutation.

## 2. Repository-Grounded Current Findings

Current source establishes these facts:

- `companies.industry` is the existing Company industry field, but it is free text and has no versioned classification or Playbook contract.
- `p3_analysis` and Lead fields provide person-level public intelligence and communication context.
- `b3_profiles` is Company-scoped, while legacy `b3_analysis` remains readable.
- `inofit_offers.scope_type` supports `company`, `lead_entry`, and `opportunity`; unique indexes make each scope the current fit/offer authority for its entity.
- `opportunities` and `opportunity_leads` are the existing Opportunity and Lead-to-Opportunity authorities.
- BattleField identity is the protected full triple `Lead + Company + existing Opportunity`.
- `sales_artifacts`, `artifact_versions`, and `artifact_exports` are the Proposal/content/version/export authorities.
- `communication_events` is the sole Timeline and Outreach-history authority.
- `content_quality_checks` is the non-Boolean quality authority.
- Source evidence is stored with Lead, Company, or Opportunity scope.
- Current relationship classification recognizes `CUSTOMER`, `SALES_PARTNER`, `INVESTOR`, and `STRATEGIC_ADVISOR`, but no single structured persistence authority exists. It currently uses free-text Lead fields, selected workflow input, InoFit text inference, and Artifact metadata snapshots.
- Current Opportunity generation can create or reuse Opportunities through automation and uses a numeric score in legacy behavior. This document does not adopt that score or authorize automatic Opportunity creation for the new strategy.
- Current outreach prompts can derive a relationship from text. The target contract supersedes that behavior for future Direct Customer generation: unknown strategy must require review, not inference-driven execution.

## 3. Commercial Relationship Boundary

The approved commercial paths are distinct:

| Reviewed strategy | Commercial path | Digital Transformation Proposal required? |
| --- | --- | --- |
| `direct_customer` | Company-specific Digital Transformation conversation | Yes, as a draft/reviewed upstream Artifact before new-strategy Outreach generation |
| `partner_reseller` | Joint opportunity, implementation, referral, channel, or resale discussion | No |
| `investor` | Strategic growth, portfolio, or investment discussion | No |
| `strategic_relationship` | Feedback, market guidance, introductions, or strategic advice | No |
| `unknown` | Compatibility-safe review state | No generation under a guessed path |

`direct_customer` corresponds conceptually to the current `CUSTOMER` classification, `partner_reseller` to `SALES_PARTNER`, `investor` to `INVESTOR`, and `strategic_relationship` to `STRATEGIC_ADVISOR`. The implementation phase must define an explicit adapter rather than silently reinterpret historical values.

### 3.1 Locked future authority decision

The commercial strategy is Opportunity-scoped because one person or Company may participate in different commercial conversations. A Lead-only field would incorrectly force one permanent relationship type across materially different Opportunities.

Phase 51G-B selects a strict versioned Opportunity extension: immutable `opportunity_commercial_strategy_versions` plus one `opportunity_commercial_strategies` current reviewed pointer per adopted existing Opportunity. It must not create a second Opportunity identity or a parallel Lead- or Company-scoped strategy authority.

Before an Opportunity exists, a classification is only a proposal for review. After explicit Opportunity selection or creation, the Opportunity-scoped value becomes authoritative for its BattleFields, Proposal Artifacts, and new Outreach drafts. Artifact and Communication Event records may retain immutable strategy snapshots for historical reproducibility, but those snapshots are not the mutable authority.

Current `leads.contact_category`, `leads.message_type`, InoFit prose, classifier inference, and `metadata_json` remain compatibility signals only. `unknown` is preserved when no explicit reviewed strategy exists.

## 4. Authority Principles

1. Reuse existing authorities; compose new planning knowledge around them.
2. Industry knowledge never proves a Company-specific need.
3. B3 describes Company context and evidence-backed need hypotheses.
4. The Company Transformation Map organizes Company-specific transformation planning; it does not select the offer independently.
5. Company InoFit remains the Company-level offer-selection authority.
6. A Transformation Initiative becomes a sales Opportunity only through explicit user selection/review.
7. The existing Opportunity record remains the commercial identity.
8. Opportunity InoFit explains fit for that specific selected transformation conversation.
9. Lead Entry InoFit changes how to enter through a person, never what the Company needs.
10. A Transformation Proposal uses existing Artifact/version/export authority.
11. New Direct Customer Outreach derives from one Proposal-backed thesis.
12. Timeline and Outreach history remain `communication_events`.
13. Content Quality remains `content_quality_checks` and is never Boolean.
14. AI may draft only after explicit user action and never makes a draft authoritative automatically.

## 5. Architecture Authority Matrix

| Concern | Scope and authority | Versioning | Evidence source | May AI draft? | Confirmation/review | Downstream consumers |
| --- | --- | --- | --- | --- | --- | --- |
| Commercial relationship type | Future explicit Opportunity-scoped discriminator; current fields are compatibility signals | Change history required; Artifact/Event snapshots immutable | User selection, recorded commercial context | Suggest only | Explicit review required before new-strategy generation | Opportunity InoFit, Proposal, Outreach, BattleField presentation |
| P3 | Lead; current P3 authority | Existing/current record behavior; future regeneration must remain attributable | Public person evidence | Yes, explicit action | Human review before operational use | Lead Entry InoFit, tone, salutation, CTA |
| B3 | Company; `b3_profiles` with legacy fallback | Current record behavior; replacement explicit | Company source evidence | Yes, explicit action | Review/apply required where supported | Transformation Map, Company InoFit, Decision Presentation |
| InoFamily Capability Library | Global InoFamily-owned capability knowledge | Immutable published versions | Approved InoFamily standards and verified positioning | May suggest changes | Human governance activates/deprecates versions | Playbooks, Maps, InoFit, Proposals |
| Industry Playbook | One industry taxonomy entry and version | Immutable versions; `draft`, `active`, `deprecated`, `archived` | Capability Library plus sourced industry knowledge | Yes, explicit authoring action | Human activation required | Company Transformation Maps |
| Company Transformation Map | One Company planning model tied to a Playbook version and evidence snapshot | Immutable reviewed versions | B3, Company evidence, reviewed industry classification | Yes, explicit action | Review required; draft never becomes fact automatically | Company InoFit, initiative review, Decision Presentation |
| Company InoFit | Company; current `inofit_offers` company scope | Current active record with attributable future revisions | B3, reviewed Map, capability version | Yes, explicit action | Human review/apply | Opportunity selection, contact/entry planning, Proposal inputs |
| Transformation Initiative | Child planning item inside a versioned Company Transformation Map | Inherits Map version; promotion snapshot preserved | Map evidence and capability references | Yes, explicit action | Explicit selection before promotion | Existing Opportunity creation/linking |
| Opportunity | Existing `opportunities` row | Current record timestamps/history; future strategy change attributable | Explicit user-selected commercial objective | AI may suggest, never create automatically | Explicit creation/selection required | Opportunity InoFit, BattleField, Proposal |
| Opportunity InoFit | Existing `inofit_offers` opportunity scope | Current active record with attributable future revisions | Selected Opportunity, Map, B3, capability version | Yes, explicit action | Human review | Proposal, Outreach thesis, Decision Presentation |
| Lead Entry InoFit | Existing `inofit_offers` lead-entry scope | Current active record with attributable future revisions | P3, role/context, Opportunity, Company evidence | Yes, explicit action | Human review | Message framing, channel, salutation, CTA |
| BattleField | Existing `battlefields`; exact Lead + Company + Opportunity | Existing lifecycle/history | Existing identity relations | No identity invention | Explicit identity; no guessing | Workspace, Timeline, Decision Presentation |
| Proposal Artifact | Existing `sales_artifacts` | Existing immutable `artifact_versions`; exports in `artifact_exports` | Map, Opportunity InoFit, evidence, user instruction | Yes, explicit action | Draft/review/quality gates; export/send explicit | Outreach thesis, commercial review, Timeline |
| Outreach Draft | Existing `communication_events` draft/event authority | Replacement/version history through current event behavior | Proposal version, one thesis, Lead Entry InoFit, evidence | Yes, explicit action | Draft review and channel rules | Send/copy workflow, Timeline, follow-up |
| Timeline | Existing `communication_events` | Append/history rules | Stored operational events | AI may create content only through explicit workflow; event persistence follows approved action | Mutation confirmation according to action | BattleField workspace, audit, follow-up |
| Content Quality | Existing `content_quality_checks` | Check history by content hash/entity | Deterministic rules and optional explicit AI review | Optional AI review after confirmation | `passed`, `warning`, `blocked`, `not_checked`; warning override explicit | Artifact/outreach readiness and audit |

## 6. Digital Transformation Capability Library

The Capability Library represents what InoFamily can credibly transform across industries. It is global, reusable, governed, and versioned. It is not a catalog of generic products and is not generated per Company.

### 6.1 Capability contract

Each capability must define:

- stable capability key and display name;
- business layer;
- problem class addressed;
- typical transformation outputs;
- verified InoFamily system capabilities;
- dependencies;
- exclusions and non-implications;
- relevance signals;
- appropriate business outcomes;
- claims requiring Company-specific evidence;
- version, status, provenance, and review timestamps.

### 6.2 Approved capability taxonomy

| Stable key | Display name / business layer | Problem and typical outputs | InoFamily capability | Dependencies and exclusions | Relevance signals / appropriate outcomes / claims requiring evidence |
| --- | --- | --- | --- | --- | --- |
| `customer_revenue_operations` | Customer & Revenue Operations / customer and revenue | Fragmented lead, customer, follow-up, service, loyalty, or pipeline workflows; custom CRM, sales portal, customer data workflow | Custom CRM and Sales Operations Portal | Requires a defined customer/revenue process; does not imply the Company lacks CRM | High-touch sales, branches, repeat customers, manual follow-up; outcomes may include ownership and visibility; missing-system and conversion claims require evidence |
| `digital_customer_service` | Digital Customer Service & Portals / customer experience | Booking, ordering, onboarding, self-service, status, or customer communication journeys; portals and dedicated service layers | Customer-facing custom platforms | Requires an identifiable journey and integration context; not a generic website redesign | Public customer journeys, online service signals, multi-channel operations; outcomes may include clearer service access; current journey gaps require evidence |
| `operational_workflow_control` | Operational Workflow & Control / operations | Approval-heavy, handoff-heavy, branch, field, or service-delivery processes; operations portal, BPMS, case/workflow layer | Operations Portal and Workflow Automation/BPMS | Requires process ownership and rules; does not imply current operations are inefficient | Multiple teams/locations, regulated handoffs, spreadsheets/forms; outcomes may include traceability and coordination; pain severity requires evidence |
| `management_intelligence` | Management Intelligence & BI / decision management | Fragmented operational reporting and action visibility; KPI cockpit, control tower, executive reporting layer | BI and Executive Dashboard | Requires reliable data sources and metric definitions; not a decorative dashboard | Multi-unit operations, reporting roles, transformation portfolio; outcomes may include decision visibility; data fragmentation and KPI gaps require evidence |
| `integration_interoperability` | Integration & Interoperability / technology enablement | Disconnected systems and repeated data movement; API-first integration and controlled connectors | API-first Integration Layer | Requires accessible systems/interfaces; does not imply replacement or that APIs exist | Multiple known systems, integration hiring, import/export processes; outcomes may include continuity and reduced manual transfer; current stack claims require evidence |
| `document_knowledge_operations` | Document & Knowledge Operations / information operations | Contracts, approvals, controlled documents, records, knowledge, training, or search; DMS and knowledge/training portal | DMS and dedicated knowledge workflows | Requires document lifecycle and access rules; not generic cloud storage | Document-heavy or regulated work, distributed workforce; outcomes may include version control and auditability; compliance gaps require evidence |
| `workforce_internal_services` | Workforce & Internal Service Workflows / workforce | Internal requests, onboarding, scheduling, training, role-based services, or people operations; tailored HRM/HCM-style modules and portals | Custom internal platform/workflow engineering | Requires defined workforce processes; does not imply HR replacement | Distributed teams, branch staffing, repeated requests; outcomes may include process consistency; workforce pain claims require evidence |
| `industry_operations` | Industry Operations Systems / industry core operations | Domain workflows such as inventory, procurement, supply chain, production, quality, maintenance, assets, field operations, property units, or collections | Custom enterprise/ERP/SCM-style modules | Only scoped where domain evidence and delivery competence are validated; not approval of a monolithic ERP or every listed module | Complex physical operations and role/process evidence; outcomes may include traceability and operational control; all Company-specific gaps require evidence |
| `geo_multilingual_operations` | Geo-aware & Multilingual Operations / regional enablement | Multiple languages, directions, regions, entities, or branches; localized platform behavior | Geo-aware and multilingual platform engineering | Cross-cutting enabler, not a standalone transformation thesis without a business workflow | Multi-country/branch and multilingual public signals; outcomes may include consistent regional service; language and localization need require evidence |
| `intelligent_automation` | AI & Intelligent Automation / decision and process augmentation | Bounded classification, extraction, assistance, or decision support inside a verified workflow | Hybrid AI + human engineering and custom automation | Requires governed data, a defined human decision, and fallback; never an autonomous promise or standalone AI slogan | Repetitive information work and review bottlenecks; outcomes may include assisted throughput; accuracy, ROI, and autonomy claims require validation |
| `digital_sovereignty_security` | Digital Sovereignty & Security Alignment / cross-cutting governance | Ownership, vendor dependency, architecture control, client testing, and security alignment | Source-code ownership, modular architecture, client-controlled hosting/testing | Enabler, not proof of compliance or security certification; never guarantees security | Strategic or sensitive systems, lock-in concerns; outcomes may include control and portability; regulatory/security claims require evidence |
| `focused_transformation_pilot` | Focused Transformation Pilot / delivery and validation | Need to validate one coherent business outcome before broad rollout; bounded pilot or first module | Focused first-scope delivery method | Not a universal 30-day promise and not a free-offer requirement; scope must be feasible | Uncertain priorities or broad roadmap; outcome is learning and proof of operational relevance; timeline/cost/value claims require explicit basis |

Finance/Revenue Operations, Procurement, Inventory, Supply Chain, Field Operations, Asset/Maintenance, and similar areas are domain applications of `industry_operations`, `operational_workflow_control`, `management_intelligence`, or `integration_interoperability`. They are not automatically separate global product promises.

## 7. Industry Digital Transformation Playbooks

An Industry Playbook is reusable industry knowledge derived from approved Capability Library versions. It describes patterns to investigate, not facts about a specific Company and not a sales Proposal.

### 7.1 Conceptual contract

```ts
type IndustryTransformationPlaybook = {
  industryKey: string;
  industryLabel: string;
  version: string;
  status: "draft" | "active" | "deprecated" | "archived";
  capabilityVersion: string;
  typicalOperatingModel: string[];
  commonTransformationLayers: string[];
  capabilityRefs: string[];
  typicalProcessAreas: string[];
  bottleneckHypotheses: string[];
  digitalMaturitySignals: string[];
  opportunityPatterns: string[];
  possibleSystemLayers: string[];
  dependencies: string[];
  exclusions: string[];
  evidenceRequirements: string[];
  questionsToValidate: string[];
  typicalSequencing: string[];
  exampleInitiatives: string[];
  provenanceRefs: string[];
};
```

This TypeScript is conceptual and non-executable.

### 7.2 Lifecycle and reproducibility

- `draft`: editable governance work; not available as the default production input.
- `active`: explicitly approved for new Transformation Map drafts.
- `deprecated`: retained and readable; new Maps should use a replacement version unless deliberately selected.
- `archived`: historical only; never deleted if referenced.

Publishing a new version creates a new immutable version. It never rewrites a historical Company Transformation Map, InoFit, Opportunity, Proposal, Outreach, Communication Event, or BattleField. Every Company Transformation Map stores the exact Playbook key/version and Capability Library version that informed it.

## 8. Representative Playbook Validation

These examples validate the contract only. They do not seed runtime data or assert facts about a real Company.

### 8.1 Restaurant / Café

- Operating pattern: locations, ordering channels, repeat customers, branch staff, menu/items, suppliers, and management reporting.
- Investigation themes: customer ownership and loyalty, ordering/delivery integration, branch operations, workforce workflows, inventory/procurement/wastage, and customer/management analytics.
- Capability references: `customer_revenue_operations`, `digital_customer_service`, `operational_workflow_control`, `industry_operations`, `management_intelligence`, `integration_interoperability`.
- Evidence required before Company claims: verified branch/channel model, existing ordering/loyalty signals, public customer journey, documented operating complexity, or user-provided context.
- Example initiative pattern: Multi-Branch Customer & Operations Visibility. It remains a hypothesis until Company evidence supports it.

### 8.2 Manufacturing / Industrial

- Operating pattern: production, quality, maintenance, raw materials, procurement, workforce, warehouses, suppliers, and operational reporting.
- Investigation themes: production workflow, maintenance and downtime, quality traceability, material flow, supply coordination, dashboards, forecasting inputs, and integration.
- Capability references: `industry_operations`, `operational_workflow_control`, `management_intelligence`, `integration_interoperability`, `document_knowledge_operations`, `workforce_internal_services`.
- Evidence required: verified facilities/processes, public expansion or production signals, system/integration evidence, operational roles, or user-provided process facts.
- Example initiative pattern: Production & Maintenance Control Layer. No downtime, quality, or system deficiency may be claimed without evidence.

### 8.3 Real Estate

- Operating pattern: lead acquisition, qualification, viewings, units/properties, contracts, collections, commissions, handovers, tenants/buyers, and portfolio reporting.
- Investigation themes: lead-to-viewing, sales pipeline, property/unit operations, document workflows, collections/commissions, customer experience, dashboards, and integrations.
- Capability references: `customer_revenue_operations`, `digital_customer_service`, `operational_workflow_control`, `document_knowledge_operations`, `management_intelligence`, `integration_interoperability`.
- Evidence required: verified business model and property/service scope, public journey, known systems/processes, or user-provided operating evidence.
- Example initiative pattern: Property Sales & Customer Journey Operations. It is not proof that the Company has fragmented sales or contract processes.

## 9. Company Transformation Map

The Company Transformation Map combines reusable industry knowledge with Company-specific evidence. It answers: where could transformation create meaningful operational value for this Company?

```ts
type CompanyTransformationMap = {
  companyId: number;
  version: number;
  status: "draft" | "reviewed" | "superseded" | "archived";
  industryClassification: {
    industryKey: string | null;
    label: string;
    confidence: "low" | "medium" | "high" | "unknown";
    evidenceRefs: string[];
    reviewRequired: boolean;
  };
  playbookRef: { industryKey: string; version: string } | null;
  capabilityLibraryVersion: string;
  currentStateSignals: Array<{ statement: string; kind: "fact" | "inference" | "hypothesis" | "unknown"; evidenceRefs: string[] }>;
  transformationGapsOrHypotheses: Array<{ statement: string; evidenceRefs: string[]; confidence: string }>;
  unknowns: string[];
  initiatives: TransformationInitiative[];
  excludedOrLowFitInitiatives: Array<{ capabilityRefs: string[]; reason: string }>;
  overallConfidence: { label: string; factors: Array<{ name: string; assessment: string }> };
  provenance: { b3Ref: string | null; evidenceRefs: string[]; generatedBy?: string; userInstruction?: string };
  createdAt: string;
  reviewedAt: string | null;
};

type TransformationInitiative = {
  initiativeKey: string;
  title: string;
  transformationTheme: string;
  capabilityRefs: string[];
  businessProblemOrHypothesis: string;
  evidenceRefs: string[];
  rationale: string;
  proposedSystemOrProcessLayer: string;
  expectedBusinessOutcome: string;
  dependencies: string[];
  priority: "high" | "medium" | "low" | "unprioritized";
  priorityRationale: string;
  confidence: { label: string; factors: string[] };
  unknowns: string[];
  doNotPropose: string[];
  possibleFirstScope: string | null;
  disposition: "idea" | "selected_for_opportunity" | "excluded";
};
```

This contract is conceptual and non-executable. It defines no fixed confidence threshold, ROI promise, or automatic priority formula.

## 10. Company Transformation Map and Company InoFit

Phase 51G-A chooses Option B:

> The Company Transformation Map is an evidence-backed planning model and structured input; Company InoFit remains the actual Company-level offer-selection authority.

The Map may identify several relevant initiatives, uncertainties, and exclusions. Company InoFit selects and explains which coherent transformation directions fit both the Company and verified InoFamily capabilities. The Map cannot bypass Company InoFit to become an independent offer authority.

Rejected Option A would blur planning and offer selection inside Company InoFit. Rejected Option C would introduce an unnecessary competing Company fit authority before evidence shows a subtype is required.

The future Company InoFit contract should reference the reviewed Map version, capability version, chosen directions, evidence, exclusions, and confidence factors. Existing Company InoFit records remain readable and are not reinterpreted automatically.

## 11. Promotion from Initiative to Existing Opportunity

No Transformation Initiative becomes an Opportunity automatically. Promotion requires an explicit review action that shows the Initiative, Company, proposed Opportunity title/objective, included initiatives, exclusions, and relationship strategy.

After confirmation, implementation must create or link an existing `opportunities` row and use `opportunity_leads` for the selected Lead. No `transformation_opportunities` authority is approved.

Initiatives should remain one Opportunity when they support one buyer conversation, one transformation thesis, one coherent first scope, and substantially shared dependencies. They should become separate Opportunities when they have materially different objectives, buyers, approval paths, timing, budgets, or first scopes. They remain unpromoted ideas when evidence, urgency, fit, sponsorship, or scope coherence is insufficient.

Capabilities are building blocks, not automatically separate Opportunities. A single Customer & Loyalty Transformation Opportunity may use customer data, workflow, integration, and BI capabilities without creating four Opportunities.

## 12. Opportunity InoFit

Opportunity InoFit answers why this specific Transformation Opportunity fits this Company and InoFamily. Its conceptual inputs are the reviewed Company Transformation Map/version, selected existing Opportunity, B3 evidence, Company InoFit, Capability Library version, and explicit user constraints.

Its output includes:

- one selected transformation thesis;
- relevant capability references;
- Company and InoFamily fit rationale;
- first recommended scope;
- dependencies and sequencing;
- differentiation from generic SaaS or isolated software selling;
- risks and unknowns;
- evidence references and multi-factor confidence;
- what not to offer initially.

It must not become a generic service list, change the Opportunity automatically, or create a Proposal or Outreach implicitly.

## 13. Lead Entry InoFit

Company/Opportunity intelligence determines what transformation conversation matters. Lead Entry InoFit determines how to enter through this person.

Inputs include P3, public role/context, recorded relationship status, selected Opportunity, Company context, evidence, channel, and working language. Outputs include best entry angle, framing, communication style, objection sensitivity, CTA style, salutation/formality, and channel considerations.

P3 and Lead Entry InoFit may change wording and entry strategy. They may not invent Company need, change the selected Opportunity, add unsupported initiatives, or convert a Partner/Investor path into Direct Customer.

## 14. Transformation Proposal and Existing Artifact Authority

A Company-specific Transformation Proposal is an existing `sales_artifacts` record with immutable `artifact_versions` and explicit `artifact_exports`. No `digital_proposals` table is approved.

The Proposal may include:

1. transformation context;
2. current-state observations, separated by fact/inference/hypothesis;
3. opportunity areas;
4. prioritized transformation initiatives;
5. proposed system/process layers;
6. suggested sequence;
7. first scope or pilot;
8. expected outcomes without unsupported guarantees;
9. dependencies, assumptions, exclusions, and unknowns;
10. recommended next step.

For new Direct Customer strategy generation, a versioned Proposal draft or reviewed Proposal-architecture Artifact must exist before Outreach generation. It need not be final, exported, or sent. Outreach references the exact Proposal Artifact/version and selected thesis. Proposal edits do not silently rewrite historical Outreach; a new Outreach draft deliberately selects the current or another explicit Proposal version.

Every Proposal is draft-first, reviewable, editable, versioned, Content Quality checked, and never auto-sent, auto-exported, or automatically uploaded to Google.

## 15. Direct-Customer Outreach Derivation Contract

> One Outreach = One Transformation Conversation.

The future generation contract requires:

```text
reviewed direct_customer strategy
  + exact BattleField/Opportunity
  + exact Proposal Artifact version
  + one selected Transformation thesis
  + Opportunity InoFit
  + Lead Entry InoFit
  + evidence references
  → one channel-specific Outreach draft
```

The first Outreach should contain:

1. one verified Company/business-context anchor;
2. one meaningful evidence-backed observation or clearly marked hypothesis;
3. one specific transformation angle;
4. a concise InoFamily connection limited to the necessary capability/layer;
5. one low-friction CTA.

It must not summarize the whole Proposal, list CRM/ERP/AI/dashboard/automation services, lead with generic software, or use “Digital Transformation” as an empty slogan. It may not broaden the Proposal or invent an offer independently.

Existing salutation, language, channel-length, copy-only, Gmail confirmation, and evidence rules remain unless a later implementation specification explicitly and safely revises them.

## 16. CTA and Free-Offer Policy

A free offer is optional. The CTA follows relationship state and the selected thesis. Valid patterns may include a Digital Transformation Snapshot, Transformation Opportunity Map, short process review, one-page transformation blueprint, or discussion of one transformation opportunity.

No workflow requires the word “free,” a free deliverable, or a fixed CTA. The CTA must not imply completed work, guaranteed value, or an existing relationship.

## 17. Evidence, Uncertainty, Confidence, and Priority

Every material statement must be represented as one of:

- `fact`: directly supported by a cited source;
- `evidence_based_inference`: a cautious interpretation of one or more facts;
- `hypothesis`: useful direction requiring validation;
- `unknown`: information not established.

Industry Playbook patterns are never Company facts. “Multi-location restaurants often benefit from unified loyalty” is a pattern. “This Company has fragmented customer data” requires Company evidence. Without it, the safe statement is that a unified customer layer may be worth evaluating given verified operating context.

Confidence is multi-factor and informational. Factors may include source quality/count, agreement, freshness, extraction reliability, completeness, conflicts, deterministic validation, and AI uncertainty. No fixed numeric threshold is approved.

Priority uses `high`, `medium`, `low`, or `unprioritized` plus a written rationale considering evidence strength, business relevance, dependencies, strategic fit, urgency signals, and feasible scope. There is no opaque Transformation Score, automatic queue rank, or undocumented weighting formula.

ROI percentages, guaranteed outcomes, missing-system claims, inefficiency claims, and prior-relationship claims require direct supporting evidence. Otherwise they are prohibited.

## 18. AI Boundary

Phase 51G-A executes no AI. Future AI may draft industry classification suggestions, Company Transformation Maps, Initiatives, Opportunity InoFit, Lead Entry angles, Proposal versions, and Outreach drafts only after explicit user action.

No AI runs on page load, Company creation, B3 completion, Opportunity creation, BattleField open, Timeline load, filter change, drawer open, or keystroke. No AI output becomes reviewed, selected, promoted, final, sent, exported, or authoritative automatically.

Deterministic validation and user review remain separate from AI generation. Mutations follow Action Request and confirmation contracts where applicable.

## 19. Direct Customer Decision Presentation Extension

The future typed Decision Presentation for a Direct Customer BattleField should add:

```ts
type DirectCustomerTransformationDecision = {
  strategy: "direct_customer";
  companyTransformationContext: string;
  transformationMapRef: { version: number; playbookKey: string; playbookVersion: string };
  selectedOpportunity: { opportunityId: number; title: string; thesis: string };
  capabilityFit: Array<{ capabilityKey: string; rationale: string }>;
  strongestEvidence: Array<{ evidenceRef: string; statement: string }>;
  risks: string[];
  unknowns: string[];
  recommendedFirstScope: string | null;
  bestEntryAngle: string;
  proposalRef: { artifactId: number; versionId: number } | null;
  nextBestAction: { label: string; rationale: string } | null;
};
```

This is conceptual and non-executable. It extends the existing typed Decision Presentation direction; it is never built through frontend Markdown parsing, clipping, slicing, regex, or raw provider output.

## 20. Locked Conceptual Future Persistence

No persistence is implemented in Phase 51G-A or Phase 51G-B. Phase 51G-B inspected the current source and locked the guarded, additive, idempotent, non-executable persistence and typed API contract in `docs/INOLEAD_DIGITAL_TRANSFORMATION_DATA_CONTRACT.md`.

The approved future model includes:

- versioned Capability Library records;
- versioned Industry Playbooks;
- versioned Company Transformation Maps and Initiative children or structured version content;
- a reviewed industry-classification record or versioned classification fields;
- one strict versioned Opportunity-scoped strategy extension with a current reviewed pointer;
- first-class references from Company InoFit, Opportunity InoFit, and Proposal versions to their source versions where query/integrity evidence justifies them.

Serialized SQLite fields use `*_json TEXT`. Exact proposed tables, columns, indexes, constraints, migration order, no-backfill policy, APIs, confirmation, CAS, idempotency, and acceptance fixtures are defined conceptually in the Phase 51G-B contract. No executable SQL is defined and no migration is registered or run.

Historical reproducibility requires immutable source-version references and snapshots. Metadata may carry compatibility hints but must not become the only authority for relationships that require integrity or frequent queries.

## 21. Legacy Compatibility Policy

Existing B3, Company/Lead Entry/Opportunity InoFit, Opportunities, BattleFields, Artifacts, Outreach, Timeline, and Content Quality records remain readable.

Persisted reviewed strategy values are:

- `direct_customer`;
- `partner_reseller`;
- `investor`;
- `strategic_relationship`;
- `unknown`.

`legacy_general_offer` is a compatibility-presentation value only and is never persisted as current reviewed authority. Absence of a strategy authority row means not reviewed; an explicitly reviewed `unknown` is valid. Existing records are never backfilled from keywords, Company industry, CUSTOMER-like text, current classifier inference, or legacy metadata. Compatibility signals may produce a reviewable suggestion, never an authoritative value.

There is no bulk regeneration, silent Proposal creation, Outreach rewrite, Opportunity creation, or automatic migration. A user may explicitly adopt Digital Transformation strategy for an existing Opportunity; resulting Maps, InoFit, Proposals, and Outreach are new attributable versions/records and historical content remains intact.

## 22. Required Direct Customer Flow

```text
Industry classification → Versioned Industry Playbook
                                  │
B3 + Company Evidence ────────────┴─→ Company Transformation Map
                                            │
                                            ▼
                               Transformation Initiatives
                                            │
                                explicit selection/review
                                            ▼
                                  Existing Opportunity
                                            │
                                            ▼
                                  Opportunity InoFit
                                            │
                                            ▼
                         Versioned Transformation Proposal Artifact
                                            │
                               select one supported thesis
                                            ▼
P3 + Lead context + Existing Opportunity → Lead Entry InoFit
                                            │
                                            ▼
                                    Outreach Thesis
                                            │
                                            ▼
                             Channel-specific Outreach Draft
                                            │
                                            ▼
                                  Communication Event

Existing Opportunity + Lead + Company → BattleField
```

## 23. Rejected Alternatives

- **Lead-level relationship type as sole authority:** rejected because one Lead may support different Opportunity strategies.
- **Inference as authority:** rejected because current text classification can be ambiguous and would silently select a commercial path.
- **Company Transformation Map replacing Company InoFit:** rejected because Company InoFit already owns Company-level offer selection.
- **Transformation Initiative as automatic Opportunity:** rejected because planning ideas are not commercial commitments.
- **`transformation_opportunities`:** rejected because `opportunities` already owns Opportunity identity.
- **`digital_proposals`:** rejected because existing Artifact/version/export tables already own proposals.
- **Transformation-specific Timeline/history table:** rejected because `communication_events` is authoritative.
- **Outreach-generated offer:** rejected because Proposal and selected thesis must be upstream.
- **Playbook claims applied directly to Companies:** rejected because patterns are not Company evidence.
- **Opaque numeric Transformation Score:** rejected because priority and confidence must be explainable and evidence-grounded.
- **Automatic adoption for legacy CUSTOMER records:** rejected because historical strategy is not safely known.

## 24. Incremental Implementation Roadmap

1. **Phase 51G-B — Digital Transformation Persistence & Typed Contracts**
   - Completed as documentation and contract only: exact versioned schemas, reviewed Opportunity Strategy authority, compatibility adapter, typed APIs, confirmation, CAS/idempotency, migration order, no-backfill, and validation fixtures are locked.
2. **Phase 51G-BI — Digital Transformation Additive Migration Implementation**
   - Implement the approved guarded and idempotent migration and typed persistence layer against disposable fixtures only, with no AI generation or UI change.
3. **Phase 51G-C — Direct-Customer Transformation Intelligence Generation**
   - Add explicit user-triggered classification/Map/Initiative/Company and Opportunity InoFit drafting with evidence and review.
4. **Phase 51G-D — Transformation Proposal and Outreach Composer Integration**
   - Add explicit Proposal generation through existing Artifact versions, select one thesis, then create reviewable channel drafts with Content Quality.
5. **Phase 51G-E — BattleField Decision Presentation and Review UX**
   - Add typed backend Decision Presentation and native BattleField review components without frontend report parsing.

These phases must remain incremental. Phase 51G-B designs but does not begin the 51G-BI migration or any generation/UI phase.

## 25. Non-Negotiable Acceptance Rules

- Direct Customer Digital Transformation logic never applies automatically to Partner, Investor, Strategic, unknown, or legacy records.
- No duplicate Opportunity, Proposal, Timeline, InoFit, or Content Quality authority is introduced.
- Proposal is upstream of new-strategy Outreach.
- One Outreach expresses one transformation thesis.
- Industry patterns never become unsupported Company claims.
- Opportunity promotion, strategy selection, AI generation, Artifact generation, and mutations remain explicit and reviewable.
- Historical versions and records remain reproducible and readable.
- No schema or runtime behavior is claimed by this document.
