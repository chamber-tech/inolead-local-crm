# Phase 51G-A — Digital Transformation Offer Architecture & Direct-Customer Outreach Contract Report

## Phase, Date, and Status

- Phase: 51G-A
- Date: 2026-08-08
- Status: PASS
- Branch: `feat/phase51ga-digital-transformation-offer-architecture`
- Required base: `4dcee6e feat: add BattleField workspace shell and context timeline`

## Objective

Lock a repository-grounded Digital Transformation offer architecture for Direct Customer Opportunities before implementing AI Composer, changing Outreach generation, or adding persistence. The architecture must preserve current P3, B3, InoFit, Opportunity, BattleField, Artifact, Timeline, and Content Quality authorities and keep Partner/Reseller and Investor/Strategic paths distinct.

## Scope

This was an architecture-and-contract documentation phase. It defines a governed InoFamily Capability Library, versioned Industry Playbooks, an evidence-backed Company Transformation Map, explicit Initiative-to-Opportunity promotion, InoFit integration, Proposal-before-Outreach derivation, evidence/confidence rules, legacy compatibility, and an incremental implementation roadmap.

It introduced no runtime behavior, AI execution, migration, schema change, UI, route, prompt change, database write, generated Proposal/Outreach, or external integration.

## Sources Inspected

The mandatory v2 documents, BattleFields architecture contract, current status/index, Phase 51F report, and `backend/standards/InoLead_Master_Source_Pack_v3_3.md` were read in the required order.

Relevant archived reports inspected covered:

- account-based intelligence migration and Company matching/automation;
- Company Intelligence and B3 review behavior;
- Lead Automation and Opportunity/Outreach generation;
- Conversation/Outreach and Communication Event authority;
- Content Quality;
- Proposal/Presentation/Export Studio and Artifact authority;
- later Company/B3 and message-quality corrections.

Current source inspection covered:

- Company, Lead, P3, B3, source-evidence, InoFit, Opportunity, and `opportunity_leads` persistence;
- Company/Lead Entry/Opportunity InoFit repositories and generation routes;
- current relationship classification and LinkedIn Outreach policy;
- account automation and explicit Outreach generation;
- Company B3/InoFit APIs and Company Profile behavior;
- `sales_artifacts`, `artifact_versions`, `artifact_exports`, Proposal generation, relationship snapshots, and quality gates;
- `communication_events` and current Outreach history;
- `content_quality_checks` and non-Boolean statuses;
- BattleField migration, identity, workspace, Timeline, and exact Opportunity relationship.

No environment file, credential, customer record, authoritative database content, runtime database path, upload, or secret was inspected or included.

## Current Architecture Findings

- `companies.industry` exists as free text but has no governed classification or Playbook version.
- `inofit_offers` already owns Company, Lead Entry, and Opportunity fit through scoped records.
- Existing `opportunities` and `opportunity_leads` own commercial Opportunity identity and Lead relationships.
- BattleField identity already references the existing Opportunity and remains unchanged.
- Existing Artifact, version, export, Timeline, and Content Quality authorities are sufficient for additive composition.
- No reusable Capability Library, versioned Industry Playbook, or Company Transformation Map currently exists.
- Current commercial relationship classification has no single structured authority. Free-text Lead fields, selected workflow inputs, InoFit prose, classifier inference, and Artifact metadata currently contribute signals or snapshots.
- Current legacy automation uses numeric Opportunity scoring and can create/reuse Opportunities. The new architecture does not adopt that automatic promotion behavior or numeric threshold.

## Business Decision

For an explicitly reviewed Direct Customer Opportunity, the primary target frame is Company-specific Digital Transformation. It is not an isolated CRM, ERP, dashboard, automation, website, or AI-module pitch.

The approved target sequence is Playbook and Company evidence to Company Transformation Map, reviewed Initiative, existing Opportunity, Opportunity InoFit, versioned Transformation Proposal Artifact, Lead Entry InoFit, one Outreach Thesis, and one channel draft.

Proposal is upstream of Outreach. Outreach cannot independently invent or broaden the offer.

## Authority Decisions

- Commercial strategy will be an explicit, reviewed Opportunity-scoped discriminator or strict one-to-one Opportunity strategy extension in a future additive phase.
- Lead free-text fields and current inference remain compatibility signals, not authority.
- Capability Library and Industry Playbooks are governed reusable knowledge.
- Company Transformation Map is evidence-backed planning, not Company offer authority.
- Company InoFit remains Company-level offer-selection authority.
- Existing `opportunities` remains the only Opportunity authority.
- Existing InoFit scopes retain their roles.
- Existing Artifact tables remain Proposal/version/export authority.
- `communication_events` remains Outreach/Timeline authority.
- `content_quality_checks` remains quality authority.

## Direct Customer Strategy

A reviewed `direct_customer` strategy enables the Digital Transformation path. Unknown, legacy, Partner/Reseller, Investor, and Strategic records do not enter it automatically. A Direct Customer Proposal may cover several related Initiatives, while one Outreach selects one evidence-backed thesis and one low-friction CTA.

## Partner and Investor Boundary

Partner/Reseller remains a joint-opportunity, implementation, referral, channel, or resale conversation. Investor remains a strategic growth, portfolio, or investment conversation. Strategic Relationship remains feedback, market guidance, introduction, or advice. None requires the Direct Customer Transformation Proposal and none is silently converted to Direct Customer.

## Capability Library Contract

The approved taxonomy is grounded in current InoFamily standards: Customer & Revenue Operations, Digital Customer Service/Portals, Operational Workflow & Control, Management Intelligence, Integration, Document/Knowledge Operations, Workforce/Internal Services, evidence-bounded Industry Operations, Geo/Multilingual enablement, governed Intelligent Automation, Digital Sovereignty/Security Alignment, and Focused Transformation Pilot.

Each capability carries a stable key, business layer, supported problem/output, verified InoFamily capability, dependencies, exclusions, relevance signals, appropriate outcomes, evidence-sensitive claims, version, status, and provenance. Domain areas such as inventory, procurement, supply chain, maintenance, field operations, finance, and collections are scoped applications, not automatically separate product promises.

## Industry Playbook Contract

Playbooks are immutable versioned industry knowledge with `draft`, `active`, `deprecated`, and `archived` lifecycle states. They reference a Capability Library version and define operating patterns, process areas, bottleneck hypotheses, maturity signals, opportunity patterns, dependencies, exclusions, evidence requirements, validation questions, sequencing, and examples.

Playbooks never assert a specific Company problem. Restaurant/Café, Manufacturing/Industrial, and Real Estate examples validate the contract without creating runtime records or real-Company claims.

## Company Transformation Map Contract

The Map combines reviewed industry classification, one Playbook version, Company B3, and Company evidence. It preserves fact/inference/hypothesis/unknown labels, evidence references, current-state signals, gaps/hypotheses, unknowns, Initiatives, explicit exclusions, multi-factor confidence, provenance, and review timestamps.

Each Initiative carries a theme, capabilities, problem/hypothesis, evidence, rationale, system/process layer, outcome, dependencies, explainable priority, confidence, unknowns, exclusions, and possible first scope.

## InoFit Integration Decision

Option B was selected: the Company Transformation Map is an evidence-backed planning input; Company InoFit remains the actual Company-level offer-selection authority. This prevents a dual Company offer authority while allowing the Map to represent multiple candidate Initiatives and exclusions.

Opportunity InoFit explains why one selected Transformation Opportunity fits the Company and InoFamily. Lead Entry InoFit explains how to enter through the selected person. P3 and Lead Entry may change framing, channel, salutation, objection sensitivity, and CTA but cannot invent Company need.

## Opportunity Integration Decision

Transformation Initiative promotion is explicit and reviewable. It creates or links an existing `opportunities` record and uses `opportunity_leads`. No parallel `transformation_opportunities` model is approved. Capabilities remain one Opportunity when they support one coherent buyer conversation and first scope; materially different objectives, buyers, approval paths, timing, or scopes may become different Opportunities.

## Proposal Integration

Transformation Proposals use `sales_artifacts`, immutable `artifact_versions`, and `artifact_exports`. A draft or reviewed Proposal-architecture version must exist upstream of new Direct Customer Outreach. It need not be final, sent, or exported. Every version remains editable, reviewable, Content Quality checked, and externally inert until an explicit action.

## Outreach Contract

One Outreach equals one Transformation conversation. A future Direct Customer draft requires an exact reviewed strategy, BattleField/Opportunity, Proposal Artifact version, selected thesis, Opportunity InoFit, Lead Entry InoFit, and evidence references. It uses one Company anchor, one observation/hypothesis, one transformation angle, one concise InoFamily connection, and one CTA. It does not summarize the Proposal or list services.

A free offer is optional. Existing salutation, language, channel, copy-only, Gmail confirmation, and no-auto-send rules remain.

## Evidence and Confidence Rules

Material claims are labeled as fact, evidence-based inference, hypothesis, or unknown. Playbook knowledge is not Company evidence. Confidence is multi-factor and informational. Initiative priority is `high`, `medium`, `low`, or `unprioritized` with written factors. No opaque Transformation Score, fixed threshold, unsupported ROI, guaranteed outcome, missing-system claim, or unsupported relationship claim is approved.

## AI Boundary

No AI was executed in Phase 51G-A. Future AI drafting requires explicit user action and produces reviewable output only. No AI runs on page load, Company/B3/Opportunity creation, BattleField open, Timeline load, filter, drawer, or keystroke. AI cannot automatically select strategy, promote an Initiative, create an Opportunity, finalize an Artifact, generate Outreach in the background, send, or mutate external systems.

## Legacy Compatibility

Existing Company/Opportunity/Lead Entry InoFit, Opportunities, BattleFields, Artifacts, Outreach, Communication Events, and Content Quality remain readable. Future conceptual strategies distinguish `legacy_general_offer`, `digital_transformation`, `partner_strategy`, `strategic_investor_strategy`, and `unknown`.

Unknown/legacy records are not inferred into Digital Transformation, bulk regenerated, or rewritten. Explicit adoption creates new attributable planning and content versions while preserving history.

## Rejected Alternatives

- Lead-level relationship type as sole authority.
- Text inference as commercial-strategy authority.
- Company Transformation Map replacing Company InoFit.
- Automatic Initiative-to-Opportunity promotion.
- Parallel Transformation Opportunity, Proposal, Outreach-history, or Timeline tables.
- Outreach-generated offers.
- Playbook patterns treated as Company facts.
- Opaque numeric Transformation scoring.
- Automatic adoption for legacy CUSTOMER-like content.

## Files Created

- `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md`
- `docs/quality/51ga_digital_transformation_offer_architecture_report.md`

## Files Changed

- `docs/INOLEAD_PRODUCT_VISION_V2.md`
- `docs/INOLEAD_ENGAGEMENT_WORKFLOW_SPEC.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Files Deliberately Not Changed

- `AGENTS.md` and `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_BATTLEFIELDS_ARCHITECTURE_AND_DATA_CONTRACT.md`; BattleField identity and Opportunity integration require no change
- `docs/INOLEAD_UI_UX_SYSTEM_V2.md`; no UI decision was implemented
- all backend and frontend runtime source, tests, prompts, standards, routes, schemas, repositories, services, migrations, and package scripts
- `frontend/src/pages/legacy-pages.tsx`
- all database, runtime, upload, environment, credential, generated, and external-service state

## Mandatory Command Results

- `npm run lint:structure`: PASS — `Structure lint passed.`
- `npm run typecheck`: PASS — backend no-emit TypeScript check and frontend production build completed; 1,715 modules transformed.
- `npm run check`: PASS — backend no-emit TypeScript check and frontend production build completed; 1,715 modules transformed.
- `npm run build`: PASS — backend TypeScript build and frontend production build completed; 1,715 modules transformed.
- `git diff --check`: PASS — no whitespace errors after final documentation updates.

## Migration, Integration, and Safety Impact

- No migration or schema change was created or executed.
- Phase work did not query, inspect, or mutate authoritative SQLite content.
- No Company, Lead, Opportunity, BattleField, Artifact, Communication Event, Mapping Issue, Stage, capability, or Content Quality record changed.
- No prompt or provider routing changed and no AI/provider call occurred.
- No Gmail, Google Calendar/Meet/Docs/Slides/Drive/Sheets, LinkedIn, WhatsApp, or other external mutation occurred.
- No source archive, screenshot, runtime file, generated data file, or upload entered Git.
- `.env` and `.env.local` were not inspected.
- `WebAdress` and all legacy routes/pages remain unchanged.

## Risks

- Current relationship classification remains fragmented until a later additive Opportunity-scoped strategy contract is implemented.
- Existing Company B3/InoFit persistence is not fully versioned; Phase 51G-B must resolve immutable references without destructive replacement.
- `companies.industry` is free text and needs a reviewed taxonomy adapter before Playbooks can be selected reliably.
- Existing legacy Opportunity generation uses numeric scores and automatic thresholds; the new explicit promotion path must be isolated without breaking compatibility.
- Capability governance requires approved owners and source/version policy before runtime activation.

## Deferred Work

- Exact schema, migration, repository, API, and compatibility adapter design.
- Versioned Capability Library, Industry Playbook, and Company Transformation Map persistence.
- Opportunity strategy discriminator and reviewed industry classification.
- AI generation for Maps, Initiatives, InoFit, Proposals, and Outreach.
- Direct Customer Content Quality rule additions.
- Typed BattleField Decision Presentation and review UI.
- Any automatic or external execution.

## Recommended Next Implementation Phase

Phase 51G-B — Capability Library, Industry Playbook, and Transformation Map Data Foundation.

It must begin with exact schema and adapter design, preserve all current authorities, define guarded additive idempotent migrations and historical version references, and add no AI generation or Outreach behavior until the data foundation is independently validated.

## Final Status

PASS. Phase 51G-A resolves the Direct Customer Digital Transformation architecture, authority boundaries, Proposal-before-Outreach contract, evidence model, compatibility policy, and incremental roadmap without changing runtime behavior or data.
