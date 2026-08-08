# InoLead Product Vision v2 — BattleFields

Status: approved target architecture. This document defines product direction; it does not prove that the described runtime behavior is implemented.

> **Phase 51H-A product IA notice:** `docs/INOLEAD_PRODUCT_IA_AND_VISUAL_SYSTEM_V3.md` is the approved target authority for product surfaces, navigation, Today, Directory, Entity Context, Intake placement, route transition, and Visual System v3. This Product Vision remains authoritative for BattleField identity, human/AI collaboration, execution safety, confirmation, artifacts, intelligence layers, providers, and product intent. Existing runtime status still comes from source and quality reports.

## 1. Product Definition

InoLead is a local-first Agentic Sales Workspace for turning account intelligence, evidence, conversations, meetings, proposals, and follow-up obligations into deliberate sales decisions. The product combines a human operator's judgment and authority with an AI agent's ability to analyze context, draft content, compare alternatives, and recommend next actions.

The target operating model is organized around BattleFields rather than disconnected records or feature pages.

## 2. From Record-Keeping to Operational Sales Decisions

Traditional CRM screens primarily record entities and historical activity. InoLead v2 keeps that record integrity but makes the next decision the center of the experience: what needs attention, what evidence supports an action, what should be drafted, and what requires confirmation.

The Dashboard becomes an action queue. The BattleField becomes the place where work is understood, prepared, reviewed, confirmed, and recorded. Reporting may exist in supporting contexts, but decorative charts, vanity metrics, and generic KPI grids are not the target operating surface.

## 3. Human Operator and AI Collaboration Model

The human operator remains the authority for stored-data changes, lifecycle changes, external mutations, and final content. The AI agent may answer questions, synthesize evidence, identify risks and buying signals, recommend strategies, create requested drafts, compare versions, and propose concrete actions.

The agent is not a support chatbot. It is the primary operational collaborator inside each BattleField. Its suggestions are visible, reviewable, and attributable. A suggestion does not become a mutation merely because the user described a desired outcome in natural language.

## 4. No Implicit AI Execution

> No implicit AI execution.

AI may run only through:

1. an explicit user request;
2. a user-confirmed workflow action; or
3. a separately enabled, narrowly scoped, explicitly approved bounded automation.

AI never runs merely because a page loaded, a component mounted, a field changed, the user typed a keystroke, a drawer opened, or a Timeline was viewed. AI output may not send, publish, mutate an external service, overwrite content, silently create a draft, or finalize an artifact.

## 5. BattleField Definition and Identity

A BattleField is the operational unit for:

`Lead + Company + Opportunity`

It references one existing Opportunity. Its intended logical identity is `lead_id + company_id + opportunity_id`; it does not duplicate an Opportunity name as identity.

A new conversation for the same Lead, Company, and Opportunity adds events to the existing BattleField. A materially different Opportunity creates a new BattleField even when the Lead and Company remain the same. The current repository already contains `opportunities` and `opportunity_leads`; BattleFields must extend that model rather than create parallel opportunity identity.

## 6. Chat-First Operational Workspace

Approximately 80% of the usable BattleField viewport is dedicated to agentic chat and the unified operational Timeline. In the same workspace, the user can:

- ask about the Lead, Company, Opportunity, evidence, history, risks, buying signals, and related BattleFields;
- request outreach, reply, follow-up, meeting brief, meeting summary, proposal, and negotiation drafts;
- ask for channel and messaging strategy;
- propose CRM data changes and meeting scheduling;
- compare artifact versions or change channel, tone, length, and selected sections;
- inspect other relevant Leads or BattleFields at the same Company.

Context enters the conversation through native structured cards when it improves a decision. It is not dumped as a long report.

## 7. Unified Timeline

The Timeline is one chronological stream containing user-to-agent messages, agent responses, outbound and inbound communication, manual LinkedIn and WhatsApp copy events, meetings, briefs, summaries, proposals, stage changes, CRM changes, Action Requests, due events, account-coordination warnings, and Content Quality results.

The existing `communication_events` model is the current Timeline source of truth and the intended additive extension point. The v2 foundation does not introduce a competing authoritative Timeline table. Event meaning is differentiated with iconography, labels, typography, borders, status markers, and subtle tints rather than saturated cards.

## 8. Editable Artifact Cards

Drafts appear as editable Artifact Cards in the Timeline. Small wording, CTA, name, date, number, sentence, or short-paragraph changes happen inline. Larger outreach, email, follow-up, brief, summary, proposal, scope, or commercial-offer changes open an expanded editor over the primary workspace without discarding chat context.

Every edit and regeneration creates a new version. No version is silently overwritten. Rollback creates a new version based on an older version and preserves the full history.

Preferred content formats are `plain_text` and `structured_blocks`, selected by artifact type. `rich_text` is supported where needed. `markdown_legacy` is compatibility-only and must be rendered safely; raw Markdown is never a primary UI output.

## 9. Action Request Cards and Proportional Confirmation

Read operations, analysis, questions, evidence inspection, version comparison, and explicitly requested draft generation do not require confirmation. A generated draft remains a draft.

Reversible local CRM changes use a compact Action Request Card with Confirm, Ignore, and Edit/Different controls. This includes proposed phone, email, title, note, tag, owner, priority, due date, and stage changes. The user's natural-language request is not by itself permission to mutate stored data.

Delete, merge, destructive or broad reassignment, relationship changes, Opportunity moves or merges, bulk mutations, Google Sheets push, Gmail send, Calendar/Meet changes, and Docs/Slides/Drive mutations require strong confirmation.

Channel rules are explicit:

- Gmail uses Review & Send followed by explicit confirmation.
- LinkedIn uses Copy for LinkedIn and optional manual Mark as Sent.
- WhatsApp uses Copy for WhatsApp and optional manual Mark as Sent.
- Resend uses Prepare Resend, review, then confirmation.
- There is no auto-send; LinkedIn and WhatsApp remain copy-only.

## 10. Decision Presentation Model Versus Intelligence Source Layer

The Intelligence Source Layer is machine-oriented and evidence-rich. It includes P3, B3, Company InoFit, Lead Entry InoFit, Opportunity InoFit, full analyses, source evidence, audit metadata, and provider output required for regeneration. It is not the normal primary UI.

The Decision Presentation Model is human-oriented and delivered by a dedicated typed backend contract. It may use the source layer and evidence, but it is never constructed by frontend parsing, string slicing, regex extraction, arbitrary truncation, Markdown-section copying, or clipping a backend document.

Its structured fields cover why the Lead matters, buying signals, recommended offer, best entry angle, risks and objections, evidence references, confidence, relationship strength, next best action, account context, related BattleFields, and coordination suggestions. The frontend renders concise prose, chips, confidence indicators, relationship bars, evidence links, risk markers, compact diagrams, and restrained visual summaries. It never displays raw JSON, `[object Object]`, raw Markdown, or long unstructured reports in the primary UI.

## 11. Compact BattleField Header and Context Drawer

The compact header shows:

`Lead • Company • Opportunity • Stage • Next Action • Due Date`

There is no permanent three-column BattleField layout. Supporting context is available through the header, an on-demand right-side Context Drawer, and insight cards inserted into chat when relevant.

The Context Drawer contains Lead, Company, Opportunity, Evidence, Intelligence details, Related BattleFields, and Data quality sections or tabs.

## 12. Three-Zone Navigation

Phase 51H-A refines the target sidebar into a BattleField-dominant History system: Brand, `+ New BattleField`, scoped BattleField Search, Pinned/Today/Yesterday/Previous 7 Days History, then the small canonical navigation group Today, Directory, Review Center, and Settings, with Profile/account as a bottom utility.

Leads and Companies converge into Directory at the presentation layer. Lead Intake becomes a New BattleField capability. Meetings, Proposals, Conversations, and email activity become Timeline capabilities. BattleFields Review and Audit/Data Quality converge conceptually into Review Center. Existing routes and pages remain compatible during transition and are not deleted or redirected by documentation.

## 13. Operational Dashboard

The target Dashboard is renamed **Today** in the target IA. It is an operational launchpad containing:

- replies needing attention;
- follow-ups due;
- meetings requiring preparation;
- proposals waiting for action;
- stalled opportunities;
- high-potential opportunities;
- data quality blockers.

Every item explains why it appears, what is unresolved, and the exact BattleField, then opens that BattleField with the relevant Timeline event or action context focused. Queue logic remains deterministic and explainable; the foundation does not define a fixed ranking formula or undocumented confidence weighting. Reporting metrics, decorative charts, AI Workforce panels, funnel counts, revenue momentum, and the Opportunity Intelligence Map do not belong in Today; they are removed or deferred to future Analytics as defined by the v3 authority.

## 13A. Direct Customer Digital Transformation Strategy

For a reviewed Direct Customer Opportunity, InoLead's target commercial frame is Company-specific Digital Transformation rather than an isolated CRM, ERP, dashboard, automation, website, or AI-module pitch. Reusable, versioned Industry Playbooks inform an evidence-backed Company Transformation Map. Reviewed initiatives may then be explicitly promoted to the existing Opportunity authority.

Company InoFit remains the Company-level offer-selection authority. Opportunity InoFit explains one selected transformation conversation. Lead Entry InoFit determines how to enter through the selected person, not what the Company needs. A versioned Transformation Proposal uses the existing Artifact authority and is upstream of Outreach; one Outreach expresses one evidence-backed transformation thesis instead of summarizing the full Proposal or listing services.

This strategy applies only to an explicitly reviewed Direct Customer path. Partner/Reseller and Investor/Strategic paths remain distinct, and an unknown or legacy relationship is never guessed. The complete conceptual contract is defined in `docs/INOLEAD_DIGITAL_TRANSFORMATION_OFFER_ARCHITECTURE.md`; Phase 51G-A adds documentation only and does not change current prompts, generation, persistence, or UI.

## 14. Language Policy

The target interface is English-first. Each BattleField stores its working language so drafts, structured decisions, and operational copy can follow the appropriate audience and channel. Evidence retains its original language, with translation or bilingual presentation invoked deliberately.

The architecture preserves future RTL capability, including directional layout, mirrored controls where appropriate, and content-level language handling. Language changes do not trigger AI.

## 15. Provider-Neutral Backend AI Architecture

AI providers are accessed only through backend provider routing. Google/Gemini/Vertex remains appropriate for search-heavy discovery, enrichment, grounding, and selected batch workflows. Azure OpenAI is available for selected review, messaging, B3, reasoning, proposal, and Content Quality workflows according to current routing. AWS Bedrock remains reserved/pending and must not be the sole provider for any workflow until account access and runtime compatibility are verified.

Credentials, tokens, endpoints, and provider configuration never reach the frontend. Provider routing is an implementation detail and does not clutter the primary experience.

## 16. Non-Negotiable Constraints

- Preserve `WebAdress` exactly.
- Preserve local SQLite data; migrations are additive, guarded, and idempotent.
- Preserve legacy records, routes, pages, tables, and integrations during transition.
- Do not add new behavior to `frontend/src/pages/legacy-pages.tsx`.
- No implicit AI execution, silent draft generation, silent overwrite, or auto-send.
- Inference-driven stage transitions are forbidden.
- External mutations require the prescribed confirmation.
- LinkedIn and WhatsApp remain copy-only.
- Every artifact is reviewable, editable, versioned, and subject to Content Quality where applicable.
- Content Quality is multi-state: `passed`, `warning`, `blocked`, or `not_checked`, with issues and override rules preserved.
- Confidence is informational and cannot automatically approve, send, transition, trigger AI, rank through an undocumented formula, overwrite, or finalize.
- Secrets and runtime files remain backend/local and out of source archives.

## 17. What v2 Supersedes

V2 supersedes the target product direction of disconnected feature workspaces, permanent multi-column context layouts, top-level Meetings/Proposals/Emails/Audit navigation, report-dump intelligence presentation, decorative dashboard metrics, and implicit or inference-driven workflow progress.

It does not erase v1 history or compatibility. Existing pages, page-state routes, APIs, `communication_events`, meetings, sales artifacts, Content Quality records, provider routing, and SQLite data remain the current implementation surface until later phases migrate, adapt, or redirect them safely.

## 18. Target Architecture, Not Proof of Implementation

BattleFields is the approved v2 target architecture. Phase 51A establishes documentation only. It does not create a BattleField table, lifecycle migration, typed Decision Presentation endpoint, unified BattleField page, new sidebar, redirects, or runtime behavior.

Later validated phases 51C through 51G-UI implement the guarded BattleField backend foundation, command safety, operator review surface, read-first workspace shell, and chat-first navigation convergence described by current source and quality reports. Phase 51H-A defines the next target IA and Visual System v3 but implements no runtime convergence. Today, Directory, shared Entity Context, intake-in-BattleField, Direct Customer transformation intelligence, Proposal-backed Outreach Composer, and typed Decision Presentation generation remain target behavior until their own implementation and QA phases complete.

Current implementation status is determined by source code, `docs/quality/CURRENT_PROJECT_STATUS.md`, and validated quality reports. Planned behavior must always be labeled as target or deferred until implementation and QA evidence say otherwise.
