# InoLead Digital Transformation Persistence and Typed Data Contract

Status: **approved Phase 51G-B contract**. This document is implementation-ready architecture, not runtime behavior. The proposed persistence model is non-executable and has not been registered or applied.

## 1. Purpose and Scope

This contract turns the Phase 51G-A Direct Customer architecture into one deterministic persistence, authority, versioning, API, compatibility, command-safety, and migration design. It covers:

- reviewed Opportunity-scoped Commercial Strategy;
- governed Capability Library versions;
- stable Industry taxonomy and reviewed Company classification;
- versioned Industry Playbooks;
- immutable reviewed Company Transformation Maps and Initiatives;
- typed claims and Evidence references;
- explicit Initiative-to-existing-Opportunity promotion provenance;
- additive InoFit, Artifact Version, Outreach, and future Decision Presentation provenance;
- typed read and mutation contracts;
- compare-and-set, confirmation, idempotency, error, migration, and validation rules.

It does not implement a migration, runtime source, AI generation, Transformation UI, Proposal/Outreach generation, historical backfill, or external mutation.

## 2. Current Source Findings

Phase 51G-B inspected source schema, every registered migration, repositories, services, schemas, and disposable BattleField fixtures without opening a runtime database.

Current facts that constrain this contract are:

- migrations use `schema_migrations`, guarded table/column creation, transactions, and additive indexes;
- `opportunities` owns Opportunity identity, Company, title, commercial stage/status/value/currency/confidence; `opportunity_leads` owns Lead links;
- BattleField identity is the protected exact `Lead + Company + existing Opportunity` triple;
- `companies.industry` is mutable free text and must remain untouched;
- `b3_profiles` is one mutable Company row updated in place;
- `inofit_offers` has one current row per Company, Lead+Company, or Opportunity through partial unique indexes; current Upserts overwrite `offer` and `confidence` and retain no immutable version history;
- `source_evidence` has stable integer IDs and Lead/Company/Opportunity scope, but current scope foreign keys may cascade-delete evidence;
- `sales_artifacts`, `artifact_versions`, and `artifact_exports` are existing Artifact authorities; Artifact Version IDs are stable and versions are append-only after Phase 51C;
- Artifact relationship type is currently an explicit metadata snapshot when present, otherwise it may be inferred from legacy Lead/InoFit text;
- `communication_events` is the sole Timeline and Outreach-history authority;
- `content_quality_checks` owns non-Boolean quality history;
- current account automation may create/reuse an Opportunity after a numeric score threshold; that legacy behavior is not adopted by this contract;
- current command safety already provides typed local actors, explicit confirmation, compare-and-set expected state, stable idempotency, immutable attempts, and command audit.

## 3. Locked Authority Matrix

| Concern | Current authority | Phase 51G-B target authority | Compatibility rule |
| --- | --- | --- | --- |
| Company | `companies` | `companies` | No transformation-specific Company table. |
| Opportunity | `opportunities` | `opportunities` | No transformation-specific Opportunity identity. |
| Lead-to-Opportunity | `opportunity_leads` | `opportunity_leads` | Promotion may link a Lead only through the existing relation. |
| Commercial Strategy | none | current reviewed pointer in `opportunity_commercial_strategies` to an immutable version | Legacy text supplies suggestions only. |
| Company industry text | `companies.industry` | remains legacy text | Never overwritten or treated as reviewed classification. |
| Reviewed Company industry | none | `company_industry_classifications` current pointer plus immutable versions | Absence means not reviewed. Reviewed unknown is valid. |
| Capability knowledge | none | versioned Capability Library | One globally active version; old versions remain readable. |
| Industry knowledge | none | stable Industry taxonomy plus versioned Playbooks | Patterns are not Company facts. |
| Company planning | none | versioned Company Transformation Map | Planning input only; not Company offer authority. |
| Company offer selection | Company-scope `inofit_offers` | same parent authority with additive immutable versions/provenance | Legacy rows remain readable. |
| Opportunity fit | Opportunity-scope `inofit_offers` | same parent authority with exact Map/Initiative provenance | No duplicate Opportunity identity. |
| Lead entry | Lead-entry `inofit_offers` | same parent authority with exact source Opportunity/InoFit version | Determines how to enter, not Company need. |
| Proposal | `sales_artifacts` / `artifact_versions` / `artifact_exports` | same authorities plus version-scoped transformation provenance | No digital proposal table. |
| Outreach and Timeline | `communication_events` | same authority plus one-to-one event provenance | No digital outreach or transformation Timeline. |
| Content Quality | `content_quality_checks` | same authority | No transformation quality authority. |
| Audit/Data Quality | current audit and BattleFields Review | same frameworks with new finding types | No second audit system. |

## 4. Architecture Decision Records

### ADR-1 — Opportunity Commercial Strategy storage

- **Decision:** choose Option B, a strict versioned Opportunity extension: immutable `opportunity_commercial_strategy_versions` plus one `opportunity_commercial_strategies` row per adopted Opportunity that points to exactly one reviewed current version.
- **Reason:** one current authority, attributed change history, CAS, immutable Proposal/Outreach references, no overloaded free-text Opportunity column, and no second Opportunity identity.
- **Rejected:** a plain mutable `opportunities.commercial_strategy` column because it cannot independently preserve reviewed history and generation provenance; Lead/Company strategy because it cannot represent different Opportunities; inference because it is not authority.
- **Compatibility:** an Opportunity without an authority row presents `unknown / not_reviewed`; existing Opportunity writes continue unchanged.
- **Migration/UI impact:** additive tables only; future UI reads a typed strategy presentation and never infers authority.

### ADR-2 — Capability version model

- **Decision:** `capability_library_versions` contains global lifecycle/version governance; `capability_definitions` contains stable keys scoped to one exact version.
- **Reason:** immutable historical references and relational capability identity.
- **Rejected:** one mutable capability catalog and capability arrays copied into Playbooks.
- **Compatibility:** no current authority is replaced.

### ADR-3 — Industry taxonomy authority

- **Decision:** stable keys and labels live once in `industry_taxonomy`; Playbooks and classifications reference its ID.
- **Reason:** avoids duplicated mutable labels and permits future industries without schema changes.
- **Rejected:** free-text `companies.industry` and Playbook-owned taxonomy identity.

### ADR-4 — Company Industry Classification

- **Decision:** immutable/proposed classification versions plus one Company-scoped current-reviewed pointer.
- **Reason:** keeps legacy text, proposals, reviewed unknown, provenance, and historical classification separate.
- **Rejected:** overwriting `companies.industry` or matching it directly to a Playbook.

### ADR-5 — Playbook versions

- **Decision:** one row per Industry/version with relational capability links to definitions under the same exact Capability Library version.
- **Reason:** referential integrity, filtering, and historical Map reproducibility.
- **Rejected:** capability content duplication or version-scoped references only in JSON.

### ADR-6 — Map versions

- **Decision:** `company_transformation_maps` is a Company-scoped current-pointer aggregate; every content change, manual edit, AI regeneration, or rollback creates a new `company_transformation_map_versions` row. Reviewed versions are immutable.
- **Reason:** no silent overwrite and exact Proposal/InoFit reproduction.
- **Rejected:** mutable current Map JSON and misuse of Sales Artifact tables for analytical planning.

### ADR-7 — Initiative storage

- **Decision:** Initiatives are first-class immutable children of exactly one Map version; capability references are relational and bounded descriptive arrays use JSON text.
- **Reason:** stable promotion/provenance IDs without creating an Opportunity authority.
- **Rejected:** one opaque Map JSON blob and separate transformation Opportunities.

### ADR-8 — Claim and Evidence representation

- **Decision:** a small `transformation_claims` model records typed statements; `transformation_claim_evidence` references existing `source_evidence` and stores a bounded immutable snapshot of the cited excerpt/provenance.
- **Reason:** preserves fact/inference/hypothesis/unknown and survives later source cleanup without copying whole documents.
- **Rejected:** prose-only uncertainty, a generalized knowledge graph, and a second Evidence store.

### ADR-9 — Initiative promotion provenance

- **Decision:** `transformation_initiative_opportunity_links` records one explicit target Opportunity per Initiative with Strategy version, actor, action, and idempotency.
- **Reason:** reproducibility while `opportunities` remains identity authority.
- **Rejected:** mutating Initiative into an Opportunity or auto-creating a BattleField.

### ADR-10 — InoFit provenance integration

- **Decision:** add immutable `inofit_offer_versions` and a nullable current-version pointer to existing `inofit_offers`; adopted writes transactionally update the compatibility materialization and pointer.
- **Reason:** current Upserts overwrite content, so exact Map/Initiative references cannot otherwise be reproduced.
- **Rejected:** replacing scoped InoFit tables or storing all provenance only in metadata.

### ADR-11 — Artifact provenance

- **Decision:** Proposal transformation provenance is one-to-one with an exact existing Artifact Version, with a join for included Initiatives.
- **Reason:** Proposal content/provenance changes per version; the Artifact parent remains identity/workflow authority.
- **Rejected:** Artifact-level-only mutable metadata and `digital_transformation_proposals`.

### ADR-12 — Outreach thesis provenance

- **Decision:** one `communication_event_transformation_provenance` row per draft/sent Communication Event references one Proposal Version and one selected Initiative/thesis snapshot.
- **Reason:** enforces “One Outreach = One Transformation Conversation” without a second history table.
- **Rejected:** referencing the whole Initiative list or allowing Outreach to invent its offer.

### ADR-13 — current pointers and CAS

- **Decision:** every mutable authority/current pointer carries integer `row_version`; commands require its expected value and the expected current ID/status.
- **Reason:** no blind last-write-wins.
- **Rejected:** frontend-only checks and timestamp-only concurrency.

### ADR-14 — seed strategy

- **Decision:** the future migration deterministically seeds the 12 approved Capability definitions as Capability Library version 1 in `draft`; it seeds zero Industries and zero Playbooks and does not activate the Capability version.
- **Reason:** the capability definitions are approved source material, while example Playbooks are not reviewed production knowledge. Strong governance publication remains explicit.
- **Rejected:** active migration-time knowledge and fake production Playbooks.

## 5. Commercial Strategy Contract

### 5.1 Domain values

Persisted reviewed authority values are:

```text
unknown
direct_customer
partner_reseller
investor
strategic_relationship
```

`legacy_general_offer` is a compatibility presentation value only. It may describe a clearly attributable historical general-offer snapshot, but it is never persisted as current reviewed strategy. This is the smallest authority model and prevents a legacy label from enabling a workflow.

### 5.2 Lifecycle and confirmation

- a human or future AI may propose a strategy;
- AI and compatibility adapters never become authority;
- a trusted local user reviews it through a `one_click` local confirmation because it is reversible classification, not a relationship identity mutation;
- the command records actor, reason, source, compatibility-signal snapshot, expected current pointer/row version, idempotency key, and timestamps;
- changing strategy appends a reviewed immutable version and atomically changes the current pointer;
- strategy change generates no Proposal, Outreach, Map, Opportunity, BattleField, or Stage consequence;
- downstream versions retain the exact Strategy Version used.

An explicitly reviewed `unknown` is valid and distinct from no review.

## 6. Legacy Compatibility Adapter

Every typed presentation separates:

```ts
type OpportunityStrategyPresentation = {
  opportunityId: number;
  currentAuthority: CommercialStrategy | null;
  authorityState: "not_reviewed" | "reviewed";
  currentVersionId: number | null;
  compatibilitySignals: StrategyCompatibilitySignal[];
  suggestedStrategy: CommercialStrategy | null;
  requiresReview: boolean;
};
```

Deterministic compatibility mappings are suggestions only:

| Legacy signal | Suggested strategy |
| --- | --- |
| `CUSTOMER` | `direct_customer` |
| `SALES_PARTNER` | `partner_reseller` |
| `INVESTOR` | `investor` |
| `STRATEGIC_ADVISOR` | `strategic_relationship` |

Each signal identifies source kind, source record ID when available, source label, confidence context, and observation time. Conflicting signals produce no suggested strategy. Free text, Opportunity title, InoFit prose, Company industry, metadata, or AI output cannot silently persist authority. Unknown remains unknown.

## 7. Capability Library Contract

Lifecycle is `draft`, `active`, `deprecated`, or `archived`.

- Draft content may be governed with CAS before publication.
- Active/deprecated/archived version content and its Capability definitions are immutable.
- Exactly one global active version is allowed through a SQLite partial expression unique index, not frontend logic.
- Deprecation/archival never changes historical references.
- Publication and active-version replacement require strong local confirmation, actor, expected statuses/current active ID, and idempotency.

Relational fields are version ID, version number, lifecycle, stable capability key, name, business layer, and problem class. Bounded descriptive arrays use `outputs_json`, `verified_capabilities_json`, `dependencies_json`, `exclusions_json`, `relevance_signals_json`, `appropriate_outcomes_json`, `evidence_sensitive_claims_json`, and `provenance_json`.

The deterministic version 1 draft seed uses exactly these approved stable keys:

```text
customer_revenue_operations
digital_customer_service
operational_workflow_control
management_intelligence
integration_interoperability
document_knowledge_operations
workforce_internal_services
industry_operations
geo_multilingual_operations
intelligent_automation
digital_sovereignty_security
focused_transformation_pilot
```

It creates no active Capability version. Names and bounded descriptive content come from the reviewed Phase 51G-A definition rows, not from architecture examples or provider output.

## 8. Industry and Company Classification

`industry_taxonomy` owns stable `industry_key`, display label, description, lifecycle, and provenance. The schema is open-ended; the three Phase 51G-A examples are not a complete seed.

Company classification versions contain Company, nullable Industry ID, `proposed|reviewed|rejected`, confidence context, source, provenance, actor, and timestamps. A reviewed null Industry means reviewed unknown. Only a reviewed version may become current.

`companies.industry` remains `legacyIndustryText`. It may be displayed as a compatibility signal and may support a proposal, but it is never overwritten, automatically matched, or used to select a Playbook.

Reviewing classification is a reversible local `one_click` command with current-pointer CAS. It generates no Playbook selection or Map.

## 9. Industry Playbook Contract

Each Playbook version references one Industry and one exact Capability Library version. Lifecycle is `draft`, `active`, `deprecated`, or `archived`.

- one active Playbook version per Industry is enforced with a partial unique index;
- draft content may be edited with CAS;
- activation freezes content;
- later content changes create a new version;
- deprecated/archived versions remain readable and valid for historical Maps;
- new Maps use an active version unless a user deliberately selects a deprecated version with strong acknowledgement;
- activation/deprecation/archive are strong governance commands, not BattleField Action Requests.

Frequently referenced capability identity uses `industry_playbook_capabilities`. Descriptive content uses bounded `*_json` arrays for operating model, transformation layers, process areas, bottleneck hypotheses, maturity signals, opportunity patterns, system layers, dependencies, exclusions, evidence requirements, validation questions, sequencing, examples, and provenance.

## 10. Company Transformation Map Contract

### 10.1 Preconditions

A future draft requires:

- an existing Company;
- a reviewed Company Industry Classification;
- an exact active or deliberately acknowledged Playbook version;
- the exact Capability Library version used by that Playbook;
- B3/context and Evidence inputs;
- explicit user action for any future AI drafting.

Missing B3, reviewed Industry, Playbook, or usable Evidence returns a typed precondition error. Sparse evidence may produce a draft rich in `unknown` and `hypothesis`, but it cannot be reviewed if material claims lack classification/provenance.

### 10.2 Version lifecycle

Lifecycle is `draft`, `reviewed`, `superseded`, or `archived`.

- every manual content edit creates a new draft version;
- every future AI regeneration creates a new draft version;
- reviewing changes that exact draft to immutable `reviewed` and CAS-switches the current pointer;
- the previous current reviewed version becomes `superseded` in the same transaction;
- a reviewed version is never edited;
- rollback copies a historical version into a new draft with a parent reference;
- old versions are never deleted while referenced;
- only the aggregate current pointer defines current reviewed Map authority.

Deterministic review validates exact references, non-empty Initiative title/rationale, typed claims, Evidence/provenance completeness, unsupported ROI, Company-fact misuse, and source-version consistency. Uncertainty is allowed; unsupported certainty is not.

## 11. Initiative, Claim, and Evidence Contract

Each Initiative belongs to one exact Map Version and has:

- stable `initiative_key` unique within the Map Version;
- title and transformation theme;
- problem/hypothesis, rationale, system/process layer, expected outcome;
- `high|medium|low|unprioritized` priority plus written rationale;
- confidence context;
- bounded dependencies, unknowns, exclusions, and possible-first-scope content;
- immutable planning status `candidate|excluded`.

Promotion state is not stored by mutating the Initiative. It is derived from promotion provenance.

Claims explicitly use:

```text
fact
evidence_based_inference
hypothesis
unknown
```

A Claim belongs to the Map Version and optionally one Initiative. Evidence links reuse `source_evidence.id`. Because current Evidence can be cascade-deleted with its scope, each link stores a bounded snapshot: source type, title, exact cited excerpt, observed time, confidence, and content hash/provenance. Whole external documents and provider payloads are not copied.

## 12. Initiative-to-Opportunity Promotion

Promotion is an explicit strong-confirmation command:

1. load a reviewed Map Version and exact Initiative;
2. show Company, Initiative scope, exclusions, reviewed Strategy, and target action;
3. select an existing Opportunity belonging to the same Company, or explicitly create a normal `opportunities` row in the same reviewed command;
4. optionally link an explicitly selected Lead through `opportunity_leads`;
5. persist immutable promotion provenance;
6. apply existing BattleField creation rules later, only after exact Lead+Company+Opportunity identity exists.

Preconditions are reviewed Map, existing Initiative, no incompatible prior promotion, valid Company, reviewed Commercial Strategy, and an appropriate target strategy. Direct Customer promotion normally requires `direct_customer`. The command may set Strategy only when the same strong confirmation explicitly lists that deterministic consequence and expected prior Strategy; otherwise it fails with `STRATEGY_REVIEW_REQUIRED`.

One Initiative has at most one promotion target. A materially different target requires a new Map Version/Initiative. Repeating the same command/key returns the recorded link; a different payload with the same key conflicts. No promotion auto-creates a BattleField.

## 13. InoFit Integration

`inofit_offers` remains the scoped current authority. The additive version model behaves as follows:

- legacy rows with no current-version pointer remain readable exactly as today;
- an adopted write creates `inofit_offer_versions`, then transactionally updates `offer`, `confidence`, `current_version_id`, and `updated_at` on the existing parent;
- the parent fields are a compatibility materialization of the pointed version, not an independent authority;
- rollback creates a new version and switches the pointer;
- no historical row is bulk-versioned in the migration.

Company InoFit versions may reference exact reviewed Map, Capability Library, Playbook, and Evidence snapshot. Company Transformation Map remains planning input; Company InoFit remains offer-selection authority.

Opportunity InoFit versions reference the exact Opportunity parent, selected Initiative, Map Version, Strategy Version, Capability Library/Playbook, and Evidence. They define one selected thesis without changing Opportunity identity.

Lead Entry InoFit remains one current Lead+Company authority under the existing uniqueness rule. Its version may reference the exact Opportunity, Strategy Version, selected thesis, Map Version, and source Opportunity InoFit Version. It determines entry framing only. P3 cannot create or alter an Initiative.

## 14. Proposal Artifact and Outreach Provenance

Transformation Proposal remains an existing Sales Artifact. Version-level provenance records:

- exact Artifact and Artifact Version;
- exact Opportunity;
- exact Commercial Strategy Version;
- exact Map Version;
- exact Opportunity InoFit Version;
- exact Capability Library and Playbook versions;
- relational included Initiative IDs;
- a bounded thesis/provenance snapshot.

Frequent authority references are relational, not only metadata. The Artifact parent continues to own status/current version; provenance is immutable per Artifact Version.

Outreach remains `communication_events`. Each new Direct Customer draft/event may have exactly one transformation provenance row containing Proposal Artifact Version, one selected Initiative, one thesis snapshot, Strategy, Opportunity/Lead Entry InoFit versions, Map, Capability, Playbook, and bounded Evidence snapshot. A replacement or materially changed thesis creates a new Communication Event under current communication semantics. Historical Outreach never changes when a Proposal or Strategy current pointer changes.

Decision Presentation is initially a typed read projection over these exact immutable/current references, not a new persistence authority. No Phase 51G-B Decision Presentation table is approved. If later measured runtime needs justify a cache or persisted presentation version, it must retain exact Strategy, Classification, Capability, Playbook, Map, Initiative, InoFit, Proposal Version, Communication Event, and Evidence references plus a source-version fingerprint; stale cache data must never become authority.

## 15. Conceptual Typed Backend Domain Contracts

The following TypeScript is conceptual and non-executable:

```ts
type CommercialStrategy =
  | "unknown" | "direct_customer" | "partner_reseller"
  | "investor" | "strategic_relationship";
type StrategyPresentationValue = CommercialStrategy | "legacy_general_offer";
type KnowledgeStatus = "draft" | "active" | "deprecated" | "archived";
type ClaimType = "fact" | "evidence_based_inference" | "hypothesis" | "unknown";

type VersionRef = { id: number; versionNumber: number };
type StrategyCompatibilitySignal = {
  sourceType: string; sourceId?: number; sourceLabel: string;
  suggestedStrategy: CommercialStrategy; confidenceContext: string;
};

type CapabilityLibraryVersion = VersionRef & {
  status: KnowledgeStatus; label: string; capabilities: CapabilityDefinition[];
};
type CapabilityDefinition = {
  id: number; capabilityKey: string; displayName: string;
  businessLayer: string; problemClass: string;
  outputs: string[]; dependencies: string[]; exclusions: string[];
};
type IndustryDefinition = {
  id: number; industryKey: string; displayLabel: string;
  status: "active" | "deprecated" | "archived";
};
type CompanyIndustryPresentation = {
  companyId: number; legacyIndustryText: string;
  currentReviewed: { versionId: number; industry: IndustryDefinition | null } | null;
  compatibilitySignals: Array<{ source: string; suggestedIndustryKey?: string }>;
  requiresReview: boolean;
};
type IndustryPlaybookVersion = VersionRef & {
  industry: IndustryDefinition; status: KnowledgeStatus;
  capabilityLibraryVersionId: number; capabilityRefs: CapabilityDefinition[];
};
type TransformationEvidenceRef = {
  sourceEvidenceId: number | null; sourceType: string; title: string;
  excerpt: string; observedAt?: string; confidenceContext?: string;
};
type TransformationClaim = {
  id: number; claimType: ClaimType; statement: string;
  confidenceContext: string; evidence: TransformationEvidenceRef[];
};
type TransformationInitiative = {
  id: number; initiativeKey: string; title: string; transformationTheme: string;
  capabilityRefs: CapabilityDefinition[]; priority: "high" | "medium" | "low" | "unprioritized";
  priorityRationale: string; status: "candidate" | "excluded";
  claims: TransformationClaim[]; unknowns: string[]; exclusions: string[];
};
type CompanyTransformationMapVersion = VersionRef & {
  companyId: number; status: "draft" | "reviewed" | "superseded" | "archived";
  industryClassificationVersionId: number; playbookVersionId: number;
  capabilityLibraryVersionId: number; initiatives: TransformationInitiative[];
  overallConfidence: { label: string; factors: Array<{ name: string; assessment: string }> };
};
type InitiativeOpportunityPromotion = {
  id: number; initiativeId: number; mapVersionId: number; opportunityId: number;
  strategyVersionId: number; linkType: "linked_existing" | "created_existing_opportunity";
  actor: string; createdAt: string;
};
type TransformationPlanningContext = {
  strategy: OpportunityStrategyPresentation;
  industry: CompanyIndustryPresentation;
  map: CompanyTransformationMapVersion | null;
  selectedInitiative: TransformationInitiative | null;
  opportunityInoFitVersion: VersionRef | null;
  proposalVersion: { artifactId: number; versionId: number } | null;
};
type BattleFieldTransformationContext = TransformationPlanningContext & { battlefieldId: number };
```

## 16. Typed Read API Contract

Final future routes follow current `/api` conventions:

```text
GET /api/digital-transformation/capability-library/active
GET /api/digital-transformation/capability-library/versions
GET /api/digital-transformation/capability-library/versions/:versionId
GET /api/digital-transformation/industries
GET /api/digital-transformation/industries/:industryId/playbooks
GET /api/digital-transformation/playbooks/:versionId
GET /api/companies/:companyId/industry-classification
GET /api/companies/:companyId/transformation-maps
GET /api/companies/:companyId/transformation-maps/:versionId
GET /api/opportunities/:opportunityId/commercial-strategy
GET /api/opportunities/:opportunityId/transformation-planning-context
GET /api/battlefields/:battlefieldId/transformation-context
```

List routes are bounded and paginated. Reads return typed presentation models, not `*_json`, arbitrary metadata, actor JSON, internal prompts, provider output, or secrets. Backend repositories parse/validate persistence content; frontend code never parses persistence JSON into business cards.

## 17. Typed Mutation and Confirmation Contract

Future command routes are:

```text
POST /api/digital-transformation/opportunities/:opportunityId/commercial-strategy/review
POST /api/digital-transformation/companies/:companyId/industry-classification/review
POST /api/digital-transformation/capability-library/versions/:versionId/publish
POST /api/digital-transformation/capability-library/versions/:versionId/deprecate
POST /api/digital-transformation/playbooks/:versionId/publish
POST /api/digital-transformation/playbooks/:versionId/deprecate
POST /api/digital-transformation/companies/:companyId/transformation-maps/:versionId/review
POST /api/digital-transformation/companies/:companyId/transformation-maps/:versionId/archive
POST /api/digital-transformation/initiatives/:initiativeId/promote
```

Every body uses the existing command envelope concepts:

```ts
type TransformationCommandEnvelope<TExpected, TPayload> = {
  idempotencyKey: string;
  actor: BattleFieldActor;
  confirmation: { confirmed: true; level: "one_click" | "strong" };
  expectedState: TExpected;
  payload: TPayload;
  reason: string;
};
```

Strategy review, Industry review, and Map current-pointer review use `one_click`. Initiative promotion and global Capability/Playbook publication, active replacement, deprecation, or archival use `strong`. No command causes an external mutation.

When initiated inside an exact BattleField, Strategy changes may use the existing `action_requests` target model and Timeline outcome. Company/global governance that has no natural BattleField does not create a fake BattleField Action Request; it reuses the current actor, CAS, idempotency, attempt, and command-audit semantics in a domain command service. This is one confirmation framework, not a second one.

## 18. Optimistic Concurrency and Idempotency

Expected-state contracts are:

- Strategy: expected authority `row_version` and current Strategy Version ID/null;
- Company classification: expected `row_version` and current reviewed version ID/null;
- Capability publication: expected draft row version and expected active Capability Version ID/null;
- Playbook publication: expected draft row version and expected active Playbook Version ID/null for the Industry;
- Map review: expected aggregate row version, expected current reviewed version ID/null, and exact draft row version/status;
- promotion: expected Initiative/Map immutable IDs, no existing promotion, Opportunity Company/status, and exact Strategy Version.

Commands update only with matching expected state. Stale state returns `409 STALE_TRANSFORMATION_STATE`.

Stable idempotency uses the existing safety semantics: same key + canonical same payload returns the recorded result; same key + different canonical payload returns `409 IDEMPOTENCY_CONFLICT`. A local transaction records the command/attempt, mutation, pointer change, and audit outcome together. No new parallel idempotency store is approved.

## 19. Typed Error Contract

| Code | HTTP | Meaning |
| --- | --- | --- |
| `STRATEGY_REVIEW_REQUIRED` | 422 | No reviewed Strategy authorizes the requested path. |
| `INDUSTRY_REVIEW_REQUIRED` | 422 | Company classification is absent or only proposed. |
| `PLAYBOOK_NOT_FOUND` | 404 | Exact Playbook Version does not exist. |
| `PLAYBOOK_NOT_ACTIVE` | 422 | Version is not eligible without deliberate acknowledgement. |
| `CAPABILITY_VERSION_NOT_FOUND` | 404 | Exact Capability Library Version does not exist. |
| `TRANSFORMATION_MAP_NOT_FOUND` | 404 | Exact Map Version does not exist for the Company. |
| `MAP_NOT_REVIEWED` | 422 | Promotion or downstream use requires reviewed Map. |
| `INITIATIVE_NOT_FOUND` | 404 | Exact Initiative does not exist in the Map Version. |
| `INITIATIVE_ALREADY_PROMOTED` | 409 | Initiative already has a different promotion target. |
| `OPPORTUNITY_COMPANY_MISMATCH` | 422 | Target Opportunity does not belong to the Map Company. |
| `STALE_TRANSFORMATION_STATE` | 409 | Expected pointer/version/status changed. |
| `IDEMPOTENCY_CONFLICT` | 409 | Key was previously used for another canonical payload. |

Malformed requests return 400; missing records return 404; stale/replay conflicts return 409; valid requests that violate business rules return 422.

## 20. Content Quality and Audit Integration

Map review uses deterministic Map-specific validation and stores its applicable result through existing `content_quality_checks`; no generic quality authority is added. Future checks include unsupported claim, missing Evidence, invented ROI, Playbook pattern presented as Company fact, capability dumping, invalid source version, and Proposal/thesis mismatch.

Proposal and Outreach continue their existing Content Quality paths. Data-quality projections later add findings for unknown Strategy, unreviewed Industry, current Map using deprecated knowledge, missing source versions, invalid Initiative provenance, Direct Customer Proposal without Map provenance, and Outreach without Proposal/thesis provenance. Findings surface through existing Audit/Data Quality or BattleFields Review.

## 21. Proposed Phase 51G-B Persistence Migration

> **NON-EXECUTABLE CONTRACT**
>
> Proposed migration ID: `2026-08-08-digital-transformation-data-foundation-v1`.
>
> This section is normalized pseudo-DDL. It is not executable SQL, is not a migration file, is not registered in `db.ts`, and must not be run against any database in Phase 51G-B.

### 21.1 Tables and authoritative fields

1. `opportunity_commercial_strategy_versions`
   - `id INTEGER PRIMARY KEY`, `opportunity_id INTEGER NOT NULL` → `opportunities(id) RESTRICT`;
   - `version_number INTEGER NOT NULL`, `strategy TEXT NOT NULL CHECK` in the five persisted values;
   - `reason TEXT`, `source TEXT`, `compatibility_signals_json TEXT`, actor/reviewer fields, created/reviewed timestamps;
   - `UNIQUE(opportunity_id, version_number)`, `UNIQUE(id, opportunity_id)`.
2. `opportunity_commercial_strategies`
   - `opportunity_id INTEGER PRIMARY KEY` → Opportunity `RESTRICT`;
   - `current_version_id INTEGER NOT NULL UNIQUE`, `row_version INTEGER NOT NULL DEFAULT 0`, update actor/time;
   - composite FK `(current_version_id, opportunity_id)` → Strategy Version `(id, opportunity_id)` `RESTRICT`.
3. `capability_library_versions`
   - integer ID/version number, label, lifecycle CHECK, provenance JSON, actor/publish timestamps, `row_version`;
   - unique version number; partial expression unique index permits only one `active` row.
4. `capability_definitions`
   - ID, exact Library Version `RESTRICT`, stable key, display/business/problem columns;
   - bounded descriptive `*_json` fields; `UNIQUE(library_version_id, capability_key)` and `UNIQUE(id, library_version_id)`.
5. `industry_taxonomy`
   - ID, stable `industry_key UNIQUE`, display label, description, lifecycle CHECK, provenance, actor/timestamps, row version.
6. `company_industry_classification_versions`
   - ID, Company `RESTRICT`, version number, nullable Industry `RESTRICT`, review-state CHECK;
   - confidence/source/compatibility/provenance JSON, actors/timestamps;
   - unique Company/version and unique `(id, company_id)`.
7. `company_industry_classifications`
   - Company primary key, current reviewed version ID, row version, update actor/time;
   - composite matching FK to the same Company's version.
8. `industry_playbook_versions`
   - ID, Industry `RESTRICT`, version number/label, lifecycle CHECK, exact Capability Library Version `RESTRICT`, row version;
   - first-class reviewer/publisher/provenance and bounded descriptive `*_json` fields;
   - unique Industry/version; unique `(id, capability_library_version_id)`; one active version per Industry partial unique index.
9. `industry_playbook_capabilities`
   - Playbook Version, Capability Definition, repeated exact Library Version;
   - composite FKs enforce both records belong to the same Library Version; composite primary key.
10. `company_transformation_maps`
    - ID, `company_id UNIQUE RESTRICT`, nullable current reviewed version, row version, actors/timestamps;
    - composite pointer must match the same Map aggregate.
11. `company_transformation_map_versions`
    - ID, Map `RESTRICT`, Company `RESTRICT`, version number, parent version `SET NULL`, lifecycle CHECK;
    - exact reviewed Classification, Playbook, Capability Library, optional B3 profile, B3 content hash/context snapshot JSON;
    - overall confidence, unknowns, exclusions, Evidence/provenance JSON, actors/timestamps, row version while draft;
    - unique Map/version, `(id,map_id)`, and validated Company/reference consistency.
12. `transformation_initiatives`
    - ID, Map Version `RESTRICT`, stable local key, typed text fields, priority CHECK, status CHECK;
    - confidence/dependencies/unknowns/exclusions/first-scope JSON/text;
    - unique Map Version/key and unique `(id,map_version_id)`.
13. `transformation_initiative_capabilities`
    - Initiative, Capability Definition, exact Library Version; composite referential checks and primary key.
14. `transformation_claims`
    - ID, Map Version, nullable Initiative in the same Map Version, stable claim key;
    - claim type CHECK, statement, confidence context, provenance JSON;
    - unique Map Version/claim key.
15. `transformation_claim_evidence`
    - ID, Claim `RESTRICT`, nullable existing `source_evidence_id SET NULL`;
    - source type/title/excerpt/observed time/confidence/hash snapshots and provenance JSON;
    - no copied full external document.
16. `transformation_initiative_opportunity_links`
    - ID, `initiative_id UNIQUE RESTRICT`, Map Version, Opportunity `RESTRICT`, Strategy Version `RESTRICT`;
    - link type CHECK, optional Action Request `SET NULL`, actor JSON, explicit-action reason, `idempotency_key UNIQUE`, timestamp;
    - command service validates Company equality and normal Opportunity semantics.
17. `inofit_offer_versions`
    - ID, existing `inofit_offer_id RESTRICT`, version number, parent version `SET NULL`, immutable offer/confidence;
    - nullable exact Map, Initiative, Strategy, Capability, Playbook, source Opportunity InoFit Version, Opportunity, and bounded Evidence/provenance JSON;
    - unique parent/version and `(id,inofit_offer_id)`.
18. Existing `inofit_offers` additive fields
    - nullable `current_version_id` FK and `version_row_version INTEGER DEFAULT 0`;
    - legacy null pointer remains valid; adopted writes materialize current version atomically.
19. `artifact_version_transformation_provenance`
    - Artifact Version primary key plus Artifact ID, Opportunity, Strategy Version, Map Version, Opportunity InoFit Version, Capability and Playbook versions;
    - bounded proposal thesis/provenance JSON/text; composite Artifact/Version integrity.
20. `artifact_version_transformation_initiatives`
    - Artifact Version and Initiative relational join; composite primary key.
21. `communication_event_transformation_provenance`
    - Communication Event primary key; exact Opportunity, Proposal Artifact/Version, Strategy, Map, selected Initiative, Opportunity and Lead Entry InoFit Versions, Capability and Playbook;
    - one non-empty thesis snapshot and bounded Evidence snapshot JSON;
    - one row per Communication Event enforces one selected thesis.

### 21.2 Indexes

Indexes cover current pointers, Company/Opportunity lookups, status/version lists, Industry Playbook lookup, Map Company/version/status, Initiative Map/key, claim Map/Initiative/type, Evidence source ID, promotion Opportunity, InoFit parent/version and provenance references, Artifact Opportunity/Version, and Communication Event Opportunity/Proposal. Indexes are added only for the documented read/integrity contracts.

### 21.3 Foreign-key policy

- knowledge, reviewed planning, Strategy, promotion, Proposal provenance, and Outreach provenance use `RESTRICT` so commercial history cannot disappear;
- optional links to mutable/deletable support records such as source Evidence, B3, Action Request, and parent rollback references may use `SET NULL` only when an immutable snapshot preserves meaning;
- no new authoritative relationship uses `CASCADE`;
- child rows created as inseparable unpublished draft content may be cleaned only by an explicit future draft-discard command before publication; reviewed/published rows are archive-only.

## 22. Migration Ordering, Guards, and No-Backfill Policy

The proposed migration runs after `2026-08-04-battlefields-command-safety-v1` and current notification-state migration in the then-current registry. Phase 51G-BI must re-inspect the registry before placement.

Implementation order is:

1. guarded knowledge/taxonomy/version tables;
2. guarded Strategy and Classification versions/current pointers;
3. guarded Map/Initiative/Claim/Evidence tables;
4. guarded promotion and InoFit version persistence;
5. guarded Artifact/Communication provenance;
6. additive nullable existing-table columns;
7. indexes and deterministic draft Capability seed;
8. invariant/foreign-key validation;
9. one `schema_migrations` record only after success.

Second execution is a no-op with identical seed counts. There is no destructive down migration; rollback disables new reads/writes while retaining additive data.

No existing Opportunity receives a Strategy row. No CUSTOMER text, title, InoFit prose, metadata, or AI signal becomes `direct_customer`. No Company is classified from `companies.industry`. No Playbook is selected, Map generated, Initiative promoted, InoFit version fabricated, Proposal/Outreach changed, or BattleField created. Historical data remains opt-in and review-first.

## 23. Delete and Archive Semantics

- Capability and Playbook versions are deprecated/archived, never deleted when referenced.
- Industry definitions are deprecated/archived.
- reviewed Classification and Map Versions remain historical; Maps are superseded/archived.
- Initiatives remain immutable inside their Map Version.
- promotion provenance remains even if the Opportunity later closes; existing BattleField `RESTRICT` protection continues.
- Proposal/Outreach provenance remains with existing version/event history.
- existing Opportunity archive/delete semantics are not broadened; referenced Opportunities are protected.

## 24. Future Migration Acceptance Fixtures

Phase 51G-BI must use only disposable in-memory/current-schema fixtures and test:

- fresh empty DB and current pre-51G-B fixture;
- first and second migration execution;
- exactly one migration record and no duplicate seeds/versions;
- 12 stable Capability keys in draft version 1, zero active Capability versions, zero seeded Industries/Playbooks;
- all legacy table counts/digests unchanged;
- Opportunities, BattleFields, `opportunities.stage`, `companies.industry`, InoFit, Artifacts, Communication Events, and current Content Quality unchanged;
- no automatic Strategy, Industry, Map, Initiative, promotion, or provenance rows;
- foreign-key baseline with zero newly introduced violations;
- invalid/cross-version/cross-Company references rejected;
- one current Strategy and reviewed Classification per adopted scope;
- CAS stale conflict, idempotent replay, and different-payload conflict;
- immutable active Capability/Playbook and reviewed Map/Strategy/InoFit/Artifact provenance;
- deprecated Playbook remains readable from a historical Map;
- explicit promotion preserves Opportunity authority and creates no BattleField.

Contract tests must separately cover the Commercial Strategy, Capability, Industry, Playbook, Map, Promotion, InoFit, Artifact, Outreach, compatibility, error, and presentation contracts enumerated above.

## 25. Later Real-Legacy Validation Plan

Only after Phase 51G-BI disposable tests pass may a separate validation phase:

1. accept an explicit source path without printing it in reports;
2. open the source read-only;
3. create an SQLite online backup outside the repository;
4. run the actual migration twice only on the disposable copy;
5. compare pre/post schema, row counts, legacy digests, Opportunity Stage, Company industry, foreign-key baseline, and source fingerprints;
6. verify no Strategy/classification/Map backfill;
7. remove the copy unless explicit diagnostic retention is requested.

The authoritative database is never the migration test target.

## 26. Future BattleField Projection

Later phases may add `GET /api/battlefields/:id/transformation-context` to the existing Context Drawer. It composes exact Strategy, reviewed Industry, current reviewed Map, selected promoted Initiative, Opportunity InoFit Version, and Proposal Version. It is read-only, typed, provider-neutral, and performs no generation. The Phase 51G-UI chat-first workspace remains unchanged in this phase.

## 27. Explicit Rejections and Completion Contract

The following tables/authorities are forbidden:

```text
transformation_opportunities
digital_transformation_proposals
digital_outreach
transformation_timeline
transformation_content_quality
transformation_companies
```

This contract resolves Strategy storage/history, compatibility semantics, Capability and seed governance, Industry authority, reviewed Classification, Playbook/version references, Map/version lifecycle, Initiative/Claim/Evidence modeling, promotion provenance, InoFit version integration, Proposal/Outreach provenance, typed APIs, confirmation, CAS/idempotency, migration ordering, no-backfill, deletion, validation, and future projection. No authority decision remains open for implementation.
