import { db } from "../db";
import { brandAssetsRepo } from "../db/repositories/brandAssets.repo";
import { communicationEventsRepo } from "../db/repositories/communicationEvents.repo";
import { contentQualityChecksRepo } from "../db/repositories/contentQualityChecks.repo";
import { salesArtifactsRepo } from "../db/repositories/salesArtifacts.repo";
import { generateProposalDraftAutomation } from "./ai/aiClient";
import { checkContentQuality } from "./contentQuality.service";
import { deriveEngagementLifecycle } from "./engagementLifecycle.service";
import { classifyOutreachRelationship, type OutreachRelationshipType } from "./ai/linkedinOutreachPolicy";
import { hashContent } from "./contentQualityDeterministic.service";

const proposalTypes = new Set(["executive_proposal", "short_business_proposal", "technical_scope_draft",
  "meeting_follow_up_proposal", "custom_crm_workflow_proposal", "google_docs_proposal"]);
const deckTypes = new Set(["executive_presentation_deck", "meeting_follow_up_deck", "google_slides_presentation"]);
const relationshipArtifactTypes = new Set(["customer_system_fit_plan", "client_solution_fit_note", "partner_opportunity_map",
  "investment_growth_brief", "portfolio_systems_opportunity_map", "meeting_proposal", "scope_outline", "follow_up_summary"]);

export function listProposalStudio() {
  const artifacts = salesArtifactsRepo.list().map(withDerivedState);
  const candidates = artifactCandidates();
  const items = [...candidates, ...artifacts];
  const order = ["proposal_opportunity", "presentation_needed", "scope_needed", "draft_needed",
    "draft_ready", "brand_assets_missing", "export_ready", "exported_shared", "follow_up_needed", "archived"];
  return { items, queues: order.map((key) => ({ key, count: items.filter((item: any) => item.queue === key).length, reason: queueReason(key) })),
    brandAssets: brandAssetsRepo.list(), google: googleArtifactAvailability() };
}

export function getProposalStudioDetail(kind: string, id: number) {
  if (kind === "candidate") {
    const candidate = artifactCandidates().find((item: any) => Number(item.id) === Number(id));
    if (!candidate) throw new Error("Artifact opportunity not found.");
    return { item: candidate, context: contextFor(candidate.leadId, candidate.companyId, candidate.meetingId, candidate.sourceEventId),
      versions: [], exports: [], quality: [] };
  }
  const artifact = requireArtifact(id);
  return { item: withDerivedState(artifact), context: contextFor(artifact.leadId, artifact.companyId, artifact.meetingId, artifact.sourceEventId),
    versions: salesArtifactsRepo.listVersions(id), exports: salesArtifactsRepo.listExports(id),
    quality: contentQualityChecksRepo.listForEntity("artifact", id) };
}

export function createBrandAsset(input: any) {
  const asset = brandAssetsRepo.create(input);
  if (input.scopeType === "artifact" && input.scopeId) recordArtifactEvent(input.scopeId, "brand_assets_added", "Brand assets added", "Review artifact readiness");
  return asset;
}
export function updateBrandAsset(id: number, input: any) { return brandAssetsRepo.update(id, input); }

export function createArtifact(input: any) {
  if (input.battlefieldId) {
    const battlefield = db.prepare(`SELECT lead_id AS leadId, company_id AS companyId
      FROM battlefields WHERE id=?`).get(input.battlefieldId) as any;
    if (!battlefield) throw new Error("BattleField not found.");
    if (input.leadId && Number(input.leadId) !== Number(battlefield.leadId)) throw new Error("Artifact Lead does not match its BattleField.");
    if (input.companyId && Number(input.companyId) !== Number(battlefield.companyId)) throw new Error("Artifact Company does not match its BattleField.");
    input = { ...input, leadId: battlefield.leadId, companyId: battlefield.companyId };
  }
  const relationshipType = normalizeRelationship(input.metadata?.relationshipType);
  const artifact = salesArtifactsRepo.create({ ...input, status: "requested", metadata: { ...input.metadata, relationshipType } }) as any;
  recordArtifactEvent(artifact.id, requestEventType(artifact), `${labelArtifactType(artifact.artifactType)} requested`, "Generate an outline or draft");
  return getProposalStudioDetail("artifact", artifact.id);
}

export function updateArtifact(id: number, input: any) {
  const artifact = requireArtifact(id);
  const contentChanged = input.markdownContent !== undefined || input.content !== undefined || input.outline !== undefined;
  if (contentChanged) salesArtifactsRepo.assertGenericVersioningAllowed(id);
  const updated = contentChanged
    ? (salesArtifactsRepo.updateVersioned(id, input, {
        triggerReason: "manual_edit",
        userInstruction: input.changeNote || "Manual artifact edit",
        createdBy: "local_user",
        contentFormat: input.contentFormat || artifact.contentFormat || "structured_blocks",
        changeNote: input.changeNote || "Manual artifact edit"
      }).artifact as any)
    : salesArtifactsRepo.update(id, input) as any;
  recordArtifactEvent(id, "artifact_updated", "Artifact updated", nextAction(updated), { status: updated.status });
  return getProposalStudioDetail("artifact", id);
}

export function generateOutline(id: number, input: { userNotes?: string }) {
  const artifact = requireArtifact(id);
  salesArtifactsRepo.assertGenericVersioningAllowed(id);
  const context = contextFor(artifact.leadId, artifact.companyId, artifact.meetingId, artifact.sourceEventId);
  const outline = buildOutline(artifact, context, input.userNotes || "");
  const updated = salesArtifactsRepo.updateVersioned(id,
    { outline, status: "outline_ready", metadata: { ...artifact.metadata, outlineReviewed: false } },
    { triggerReason: "outline_generation", userInstruction: input.userNotes || "", createdBy: "system",
      contentFormat: artifact.contentFormat || "structured_blocks", changeNote: "Outline generated" }).artifact as any;
  recordArtifactEvent(id, deckTypes.has(updated.artifactType) ? "presentation_outline_created" : "artifact_updated",
    "Artifact outline created", deckTypes.has(updated.artifactType) ? "Review outline before slide content" : "Generate draft content");
  checkArtifactQuality(updated, "sales_artifact", outline.map((item: any) => `${item.title}: ${item.goal}`).join("\n"));
  return getProposalStudioDetail("artifact", id);
}

export async function generateDraft(id: number, input: { outlineConfirmed?: boolean; userNotes?: string }) {
  const artifact = requireArtifact(id);
  salesArtifactsRepo.assertGenericVersioningAllowed(id);
  if (deckTypes.has(artifact.artifactType) && artifact.outline?.length && !input.outlineConfirmed && artifact.metadata?.outlineReviewed !== true) {
    throw new Error("Review the deck outline or explicitly confirm it before generating slide content.");
  }
  const context = contextFor(artifact.leadId, artifact.companyId, artifact.meetingId, artifact.sourceEventId);
  const content = deckTypes.has(artifact.artifactType)
    ? buildDeckContent(artifact, context, input.userNotes || "")
    : relationshipArtifactTypes.has(artifact.artifactType)
      ? buildRelationshipArtifactContent(artifact, context, input.userNotes || "")
    : normalizeProposalDraft(artifact, context, await generateProposalDraftAutomation({
      artifact,
      context: compactProposalContext(context),
      outline: artifact.outline || [],
      userNotes: input.userNotes || "",
      deterministicScaffold: buildProposalContent(artifact, context, input.userNotes || "")
    }));
  const markdown = renderMarkdown(artifact, content);
  const updated = salesArtifactsRepo.updateVersioned(id, { content, markdownContent: markdown, status: "draft_ready",
    metadata: { ...artifact.metadata, outlineReviewed: Boolean(input.outlineConfirmed || artifact.metadata?.outlineReviewed) } },
    { triggerReason: "ai_regeneration", userInstruction: input.userNotes || "", createdBy: "ai",
      modelUsed: "provider_router", contentFormat: "structured_blocks", changeNote: "Draft generated" }).artifact as any;
  recordArtifactEvent(id, deckTypes.has(updated.artifactType) ? "presentation_draft_created" : "proposal_draft_created",
    `${labelArtifactType(updated.artifactType)} draft created`, "Review and approve for export");
  checkArtifactQuality(updated, deckTypes.has(updated.artifactType) ? "presentation_deck" : proposalTypes.has(updated.artifactType) ? "proposal" : "sales_artifact", markdown);
  return getProposalStudioDetail("artifact", id);
}

export function regenerateSection(id: number, input: { sectionKey: string; instruction?: string; mode: string }) {
  const artifact = requireArtifact(id);
  salesArtifactsRepo.assertGenericVersioningAllowed(id);
  if (!artifact.markdownContent) throw new Error("Generate a draft before regenerating sections.");
  const content = { ...artifact.content } as any;
  const key = input.sectionKey;
  content[key] = `${String(content[key] || key)}\n\nRevision note: ${input.instruction || "Refined for clarity and stronger source alignment."}`;
  const updated = salesArtifactsRepo.updateVersioned(id,
    { content, markdownContent: renderMarkdown(artifact, content), status: "draft_ready" },
    { triggerReason: "section_regeneration", userInstruction: input.instruction || "", createdBy: "local_user",
      contentFormat: "structured_blocks", changeNote: `Section regenerated: ${key}` }).artifact as any;
  recordArtifactEvent(id, "artifact_updated", `Section updated: ${key}`, "Review updated artifact");
  checkArtifactQuality(updated, deckTypes.has(updated.artifactType) ? "presentation_deck" : "proposal", updated.markdownContent);
  return getProposalStudioDetail("artifact", id);
}

export function reviewArtifact(id: number, input: { qualityOverride?: boolean; reviewNote?: string }) {
  const artifact = requireArtifact(id);
  if (!artifact.markdownContent) throw new Error("Generate or write artifact content before review.");
  const quality = latestOrCheck(artifact);
  if (quality.status === "blocked") throw new Error("Quality check blocked this artifact. Revise it before approving for export.");
  if (quality.status === "warning" && !input.qualityOverride) throw new Error("Quality warnings require explicit approval before export readiness.");
  const updated = salesArtifactsRepo.update(id, { status: "export_ready", metadata: { ...artifact.metadata,
    reviewedAt: new Date().toISOString(), qualityOverride: input.qualityOverride || false, reviewNote: input.reviewNote || "" } }) as any;
  recordArtifactEvent(id, deckTypes.has(updated.artifactType) ? "presentation_reviewed" : "proposal_reviewed",
    "Artifact reviewed and approved for export", "Export explicitly when ready", { qualityStatus: quality.status });
  return getProposalStudioDetail("artifact", id);
}

export function runArtifactQuality(id: number) {
  const artifact = requireArtifact(id);
  if (!artifact.markdownContent) throw new Error("Generate or save reviewable artifact content before running quality checks.");
  checkArtifactQuality(artifact, deckTypes.has(artifact.artifactType) ? "presentation_deck" : proposalTypes.has(artifact.artifactType) ? "proposal" : "sales_artifact", artifact.markdownContent);
  return getProposalStudioDetail("artifact", id);
}

export function exportMarkdown(id: number, input: { qualityOverride?: boolean }) {
  const artifact = requireArtifact(id);
  if (!artifact.markdownContent) throw new Error("No reviewed content is available to export.");
  const quality = latestOrCheck(artifact);
  if (quality.status === "blocked") throw new Error("Blocked content cannot be exported.");
  if (quality.status === "warning" && !input.qualityOverride && artifact.status !== "export_ready") throw new Error("Approve quality warnings before export.");
  const filename = safeFilename(`${artifact.title || "inolead-artifact"}.md`);
  const exportRow = salesArtifactsRepo.createExport(id, "markdown", { filename, safeDisplayName: filename }) as any;
  const updated = salesArtifactsRepo.update(id, { status: "exported", exportFormat: "markdown", metadata: { ...artifact.metadata, lastExportId: exportRow.id } }) as any;
  recordArtifactEvent(id, deckTypes.has(updated.artifactType) ? "presentation_exported" : "proposal_exported",
    "Markdown export created", "Send manually and mark sent/shared when done", { exportId: exportRow.id, exportType: "markdown", filename });
  return { detail: getProposalStudioDetail("artifact", id), export: exportRow, markdown: artifact.markdownContent, filename };
}

export function attachExternalLink(id: number, input: { url: string; label?: string }) {
  const artifact = requireArtifact(id);
  const exportRow = salesArtifactsRepo.createExport(id, "external_link", { label: input.label || "External artifact link" }, input.url) as any;
  salesArtifactsRepo.update(id, { status: "exported", externalUrl: input.url, metadata: { ...artifact.metadata, lastExportId: exportRow.id } });
  recordArtifactEvent(id, "artifact_exported", "External artifact link attached", "Send manually and mark sent/shared when done", { exportId: exportRow.id });
  return { detail: getProposalStudioDetail("artifact", id), export: exportRow };
}

export function createGoogleDoc() { throw new Error("Google Docs creation is not configured in this local source yet. Export Markdown or attach an external link."); }
export function createGoogleSlides() { throw new Error("Google Slides creation is not configured in this local source yet. Export Markdown or attach an external link."); }
export function exportPdf() { throw new Error("PDF export tooling is not enabled in this phase. Use Markdown export for now."); }

export function markArtifactSent(id: number, input: { channel: string; sentAt?: string; note?: string }) {
  const artifact = requireArtifact(id);
  if (!["exported", "export_ready", "sent"].includes(artifact.status)) throw new Error("Export or approve the artifact before marking it sent/shared.");
  const updated = salesArtifactsRepo.update(id, { status: "sent", metadata: { ...artifact.metadata, sentChannel: input.channel, sentAt: input.sentAt || new Date().toISOString(), sentNote: input.note || "" } }) as any;
  recordArtifactEvent(id, deckTypes.has(updated.artifactType) ? "presentation_sent" : "proposal_sent",
    "Artifact marked sent/shared manually", "Schedule follow-up or wait for response", { channel: input.channel, sentAt: input.sentAt || "" });
  return getProposalStudioDetail("artifact", id);
}

export function archiveArtifact(id: number, note = "") {
  const artifact = requireArtifact(id);
  salesArtifactsRepo.update(id, { status: "archived", metadata: { ...artifact.metadata, archivedNote: note } });
  recordArtifactEvent(id, "artifact_archived", "Artifact archived", "Review archived artifact if needed");
  return getProposalStudioDetail("artifact", id);
}

export function rollbackArtifactVersion(id: number, versionId: number, input: { actor?: string; instruction?: string }) {
  salesArtifactsRepo.assertGenericVersioningAllowed(id);
  salesArtifactsRepo.rollbackVersion(id, versionId, {
    createdBy: input.actor || "local_user",
    userInstruction: input.instruction || ""
  });
  recordArtifactEvent(id, "artifact_version_rollback", "A new Artifact Version was created from version history",
    "Review the restored content", { sourceVersionId: versionId });
  return getProposalStudioDetail("artifact", id);
}

function artifactCandidates() {
  const rows = db.prepare(`SELECT ce.*, l.name AS lead_name, l.job_title, l.priority_level, l.priority_score,
    COALESCE(c.name, l.company) AS company_name FROM communication_events ce
    LEFT JOIN leads l ON l.id=ce.lead_id LEFT JOIN companies c ON c.id=ce.company_id
    WHERE ce.type IN ('proposal_requested','presentation_requested','proposal_opportunity','presentation_needed','scope_required','executive_deck_needed','follow_up_proposal_requested')
      AND COALESCE(ce.source,'') <> 'proposal_studio'
      AND NOT EXISTS (SELECT 1 FROM sales_artifacts a WHERE a.source_event_id=ce.id)
    ORDER BY ce.created_at DESC, ce.id DESC`).all() as any[];
  const eventCandidates = rows.map((row) => {
    const engagementLifecycle = lifecycleForLead(row.lead_id);
    return { kind: "candidate", id: Number(row.id), key: `candidate-${row.id}`,
      leadId: row.lead_id, companyId: row.company_id, meetingId: Number(row.metadata_json ? parseJson(row.metadata_json, {}).meetingId || 0 : 0) || null,
      sourceEventId: row.id, artifactType: suggestedType(row.type), title: row.summary || labelEvent(row.type),
      status: "requested", queue: queueForCandidate(row.type), leadName: row.lead_name || "", leadRole: row.job_title || "",
      companyName: row.company_name || "", priorityLevel: row.priority_level || "", priorityScore: row.priority_score || 0,
      objective: row.body || row.summary || labelEvent(row.type), recommendedAngle: row.next_action || row.summary || "",
      nextAction: "Create artifact request", sourceLabel: labelEvent(row.type), brandMissing: true,
      lifecycleState: engagementLifecycle.state, engagementLifecycle };
  });
  const summaryRows = db.prepare(`SELECT s.*, m.source_communication_event_id, m.id AS meeting_id,
    l.id AS lead_id, l.name AS lead_name, l.job_title, l.priority_level, l.priority_score,
    COALESCE(c.id, m.company_id) AS company_id, COALESCE(c.name, l.company) AS company_name
    FROM meeting_summaries s JOIN meetings m ON m.id=s.meeting_id
    LEFT JOIN leads l ON l.id=s.lead_id LEFT JOIN companies c ON c.id=s.company_id
    WHERE (s.proposal_requested=1 OR s.presentation_requested=1)
      AND NOT EXISTS (SELECT 1 FROM sales_artifacts a WHERE a.meeting_id=s.meeting_id)
      AND NOT EXISTS (SELECT 1 FROM communication_events handoff
        WHERE json_extract(handoff.metadata_json,'$.meetingId')=s.meeting_id
          AND handoff.type IN ('proposal_opportunity','presentation_needed','scope_required','executive_deck_needed','follow_up_proposal_requested'))
    ORDER BY s.created_at DESC, s.id DESC`).all() as any[];
  return [...eventCandidates, ...summaryRows.map((row) => ({ kind: "candidate", id: -Number(row.id), key: `summary-${row.id}`,
    leadId: row.lead_id, companyId: row.company_id, meetingId: row.meeting_id, sourceEventId: row.source_communication_event_id || null,
    artifactType: row.presentation_requested ? "executive_presentation_deck" : "meeting_follow_up_proposal",
    title: row.presentation_requested ? "Presentation requested after meeting" : "Proposal requested after meeting",
    status: "requested", queue: row.presentation_requested ? "presentation_needed" : "proposal_opportunity",
    leadName: row.lead_name || "", leadRole: row.job_title || "", companyName: row.company_name || "",
    priorityLevel: row.priority_level || "", priorityScore: row.priority_score || 0,
    objective: row.next_recommended_action || row.summary || "Prepare a reviewed artifact from the meeting summary.",
    recommendedAngle: row.result || row.summary || "", nextAction: "Create artifact request",
    sourceLabel: "Meeting Summary", brandMissing: true }))].map(withCandidateRelationship);
}

function withCandidateRelationship(candidate: any) {
  const context = contextFor(candidate.leadId, candidate.companyId, candidate.meetingId, candidate.sourceEventId);
  const relationship = relationshipFor(candidate, context);
  const artifactType = relationship.relationshipType === "SALES_PARTNER" ? "client_solution_fit_note"
    : relationship.relationshipType === "INVESTOR" ? "investment_growth_brief"
      : candidate.meetingId ? "meeting_proposal" : relationship.relationshipType === "CUSTOMER" ? "customer_system_fit_plan" : candidate.artifactType;
  return { ...candidate, artifactType, relationshipType: relationship.relationshipType || "", relationshipConfidence: relationship.confidence, relationshipEvidence: relationship.evidence };
}

function withDerivedState(artifact: any) {
  const engagementLifecycle = artifact.leadId ? lifecycleForLead(artifact.leadId) : null;
  const context = contextFor(artifact.leadId, artifact.companyId, artifact.meetingId, artifact.sourceEventId);
  const relationship = relationshipFor(artifact, context);
  const quality = contentQualityChecksRepo.latestForEntity("artifact", artifact.id);
  return { ...artifact, kind: "artifact", key: `artifact-${artifact.id}`, queue: queueForArtifact(artifact),
    brandMissing: !artifact.brandAssetId, nextAction: nextAction(artifact), sourceLabel: artifact.meetingId ? "Meeting" : artifact.sourceEventId ? "Timeline event" : "Manual request",
    lifecycleState: engagementLifecycle?.state || "", engagementLifecycle,
    relationshipType: relationship.relationshipType || "", relationshipConfidence: relationship.confidence,
    relationshipEvidence: relationship.evidence, qualityStatus: quality?.status || "not_checked", qualityScore: quality?.score ?? null };
}
function queueForCandidate(type: string) { if (type.includes("presentation") || type === "executive_deck_needed") return "presentation_needed"; if (type === "scope_required") return "scope_needed"; return "proposal_opportunity"; }
function queueForArtifact(artifact: any) {
  if (artifact.status === "archived") return "archived";
  if (artifact.status === "sent") return "follow_up_needed";
  if (artifact.status === "exported") return "exported_shared";
  if (artifact.status === "export_ready" || artifact.status === "reviewed") return "export_ready";
  if (!artifact.brandAssetId && (artifact.status === "draft_ready" || artifact.status === "outline_ready")) return "brand_assets_missing";
  if (artifact.status === "draft_ready" || artifact.status === "outline_ready") return "draft_ready";
  return "draft_needed";
}
function queueReason(key: string) { return ({ proposal_opportunity: "Proposal handoffs and requested proposals", presentation_needed: "Presentation or deck handoffs", scope_needed: "Technical scope or executive deck requests", draft_needed: "Requests that need outline or draft generation", draft_ready: "Drafts ready for human review", brand_assets_missing: "Visual export needs brand choices", export_ready: "Reviewed artifacts ready to export", exported_shared: "Exports created or links attached", follow_up_needed: "Sent/shared artifacts that need follow-up", archived: "Closed artifact records" } as Record<string, string>)[key] || "Review artifacts"; }
function nextAction(artifact: any) { if (artifact.status === "requested") return "Generate outline"; if (artifact.status === "outline_ready") return deckTypes.has(artifact.artifactType) ? "Review outline and generate slides" : "Generate proposal draft"; if (artifact.status === "draft_ready") return "Review artifact"; if (!artifact.brandAssetId) return "Attach brand assets"; if (artifact.status === "export_ready" || artifact.status === "reviewed") return "Export Markdown"; if (artifact.status === "exported") return "Mark sent/shared"; if (artifact.status === "sent") return "Plan follow-up"; return "Review artifact"; }

function contextFor(leadId?: number, companyId?: number, meetingId?: number, sourceEventId?: number) {
  const lead = leadId ? db.prepare("SELECT * FROM leads WHERE id=?").get(leadId) : null;
  const company = companyId ? db.prepare(`SELECT c.*, b.snapshot AS b3_snapshot, b.card AS b3_card FROM companies c LEFT JOIN b3_profiles b ON b.company_id=c.id WHERE c.id=?`).get(companyId) : null;
  const meeting = meetingId ? db.prepare("SELECT * FROM meetings WHERE id=?").get(meetingId) : null;
  const sourceEvent = sourceEventId ? communicationEventsRepo.get(sourceEventId) : null;
  const latestSummary = meetingId ? db.prepare("SELECT * FROM meeting_summaries WHERE meeting_id=? ORDER BY created_at DESC LIMIT 1").get(meetingId) : null;
  const companyInofit = companyId ? db.prepare("SELECT * FROM inofit_offers WHERE scope_type='company' AND company_id=? ORDER BY id DESC LIMIT 1").get(companyId) : null;
  const leadInofit = leadId && companyId ? db.prepare(`SELECT * FROM inofit_offers
    WHERE scope_type='lead_entry' AND lead_id=? AND company_id=? AND status='active'`).get(leadId, companyId) : null;
  const timeline = leadId ? communicationEventsRepo.listForLead(leadId).slice(0, 12) : [];
  const evidence = db.prepare("SELECT source_type, title AS source_label, excerpt, confidence FROM source_evidence WHERE lead_id=? OR company_id=? ORDER BY created_at DESC LIMIT 8").all(leadId || -1, companyId || -1);
  return { lead, company, meeting, sourceEvent, latestSummary, companyInofit, leadInofit, timeline, evidence };
}

function buildOutline(artifact: any, context: any, userNotes: string) {
  const structured = artifactSectionSpecs[artifact.artifactType];
  const base = structured || (deckTypes.has(artifact.artifactType)
    ? ["Cover", "Why This Conversation Matters", "Client / Company Context", "Business Challenge", "Opportunity", "Proposed Solution", "InoFamily Model", "Implementation Roadmap", "Expected Outcomes", "Next Steps"]
    : ["Client/company context", "Current situation", "Business challenge", "Recommended solution", "InoFamily approach", "Proposed modules/features", "Implementation plan", "Assumptions", "Expected outcomes", "Next steps", "Commercial proposal placeholder"]);
  return base.map((title, index) => ({ id: `section_${index + 1}`, title, goal: sectionGoal(title, artifact, context, userNotes) }));
}
const artifactSectionSpecs: Record<string, string[]> = {
  customer_system_fit_plan: ["Executive summary", "System direction", "Target workflow / process", "Proposed modules", "Data migration / integration needs", "First operational version scope", "30-day delivery path", "Client ownership model", "Support / development path", "Recommended next call", "Risks / assumptions", "Internal notes"],
  client_solution_fit_note: ["Executive summary", "Client opportunity summary", "Why InoFamily fits", "Proposed solution concept", "Practical first deliverable", "What InoFamily handles", "What partner / client provides", "Partner / client next step", "Risks / assumptions", "Internal notes"],
  partner_opportunity_map: ["Executive summary", "Target client segment", "Relevant client pains / opportunities", "Matching InoFamily systems", "Collaboration test", "Sample client opportunity", "Next partnership discussion", "Risks / assumptions", "Internal notes"],
  investment_growth_brief: ["Executive summary", "InoFamily positioning", "Strategic growth angle", "Business model", "Owned source-code model", "Portfolio / market angle", "Strategic discussion", "Risks / assumptions", "Internal notes"],
  portfolio_systems_opportunity_map: ["Executive summary", "Portfolio / client segment", "System opportunity categories", "Example use cases", "Support model", "First review deliverable", "Strategic fit next step", "Risks / assumptions", "Internal notes"],
  meeting_proposal: ["Executive summary", "Meeting objective", "Confirmed client interest", "Agreed or implied needs", "Proposed scope", "Implementation phases", "Risks / assumptions", "Next step", "Internal notes"],
  scope_outline: ["Executive summary", "Working scope", "Modules", "Exclusions", "Risks", "Open questions", "Next validation action", "Internal notes"],
  follow_up_summary: ["Concise summary", "Suggested follow-up use", "Next step", "Copy-ready snippet", "Internal notes"]
};

function buildRelationshipArtifactContent(artifact: any, context: any, userNotes: string) {
  const relationship = relationshipFor(artifact, context);
  assertArtifactRelationship(artifact.artifactType, relationship.relationshipType);
  const company = cleanText(context.company?.name || artifact.companyName) || "the account";
  const source = compact(context.latestSummary?.summary || context.sourceEvent?.body || context.sourceEvent?.summary || artifact.objective, 520);
  const direction = compact(context.companyInofit?.offer || context.leadInofit?.offer || artifact.recommendedAngle || artifact.objective, 520);
  const sections = artifactSectionSpecs[artifact.artifactType] || artifactSectionSpecs.scope_outline;
  const content: Record<string, unknown> = { title: artifact.title };
  for (const title of sections) {
    const key = title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    content[key] = sectionDraft(title, artifact.artifactType, company, source, direction, userNotes);
  }
  return content;
}

function sectionDraft(title: string, type: string, company: string, source: string, direction: string, notes: string) {
  const lower = title.toLowerCase();
  if (lower.includes("executive summary") || lower === "concise summary") return `${company}: ${source || direction}. This working artifact remains subject to review and source validation.`;
  if (lower.includes("next") || lower.includes("recommended next call") || lower.includes("discussion")) return "Review the open assumptions, confirm the intended audience and scope, then agree one low-friction validation conversation.";
  if (lower.includes("risk") || lower.includes("assumption")) return `No unsupported commercial term, outcome, or commitment is assumed. Validate every scope and evidence claim before use.${notes ? ` User note: ${compact(notes, 220)}` : ""}`;
  if (lower.includes("internal notes")) return notes || "Internal review note: confirm relationship direction, audience, and source evidence before external use.";
  if (lower.includes("copy-ready")) return `A short reviewed follow-up can introduce the ${labelArtifactType(type)} for ${company} and invite a focused next-step discussion.`;
  if (lower.includes("30-day")) return "Target a first operational version within 30 days only after discovery confirms scope, dependencies, data access, and review milestones.";
  if (lower.includes("ownership")) return "The intended model is client-owned source code and infrastructure, subject to the reviewed commercial and technical scope.";
  return `${title} for ${company}: ${direction || source || "Use the available CRM evidence as the factual boundary and validate missing inputs."}`;
}
function buildProposalContent(artifact: any, context: any, userNotes: string) {
  const company = context.company?.name || artifact.companyName || "the company";
  const lead = context.lead?.name || artifact.leadName || "the lead";
  return {
    title: artifact.title,
    client_context: `${company} is the account context for ${lead}. ${compact(context.company?.b3_snapshot || context.latestSummary?.summary || artifact.recommendedAngle || "Available public and CRM context should be reviewed before final use.", 500)}`,
    current_situation: compact(context.latestSummary?.summary || context.sourceEvent?.summary || artifact.objective, 650),
    business_challenge: compact(artifact.recommendedAngle || context.companyInofit?.offer || "The likely challenge should be validated with the client before making commitments.", 650),
    recommended_solution: `A focused InoFamily engagement around ${artifact.objective}. The solution should remain modular, API-first, and aligned to confirmed operational needs.`,
    inofamily_approach: "InoFamily builds custom-owned workflow systems, CRM layers, dashboards, portals, and integrations with reviewable scope and source-code ownership.",
    modules: ["Discovery and scope confirmation", "Workflow and data model mapping", "Dashboard / CRM / portal module", "API-first integration layer", "Review, handover, and improvement cycle"],
    implementation_plan: ["Confirm scope and decision stakeholders", "Prepare technical and business blueprint", "Build first operational module", "Review with users", "Iterate and hand over"],
    assumptions: ["Commercial proposal to be completed by InoFamily.", "No pricing, dates, metrics, or case studies are asserted unless supplied by the user.", userNotes || "User notes not supplied."],
    expected_outcomes: ["Clearer operational visibility", "More structured follow-up and decision workflow", "Better account-specific software fit"],
    next_steps: "Review this draft, confirm scope and missing facts, then export only after approval."
  };
}
function buildDeckContent(artifact: any, context: any, userNotes: string) {
  const outline = artifact.outline?.length ? artifact.outline : buildOutline(artifact, context, userNotes);
  return { title: artifact.title, slides: outline.map((item: any, index: number) => ({
    slide: index + 1, title: item.title, headline: item.goal,
    bullets: [compact(artifact.objective, 140), compact(artifact.recommendedAngle || context.companyInofit?.offer || "Validate the exact opportunity with the client.", 140), "Keep claims evidence-based and review before export."],
    speaker_note: "Use this as a concise discussion aid, not a dense proposal page."
  })) };
}
function compactProposalContext(context: any) {
  return {
    lead: pick(context.lead, ["name", "job_title", "priority_level", "priority_action", "msg"]),
    company: pick(context.company, ["name", "industry", "country", "city", "status", "b3_snapshot", "b3_card"]),
    meeting: pick(context.meeting, ["title", "status", "scheduled_at"]),
    sourceEvent: pick(context.sourceEvent, ["type", "summary", "body", "nextAction"]),
    latestSummary: pick(context.latestSummary, ["result", "summary", "needs", "pain_points", "proposal_requested", "presentation_requested", "next_recommended_action"]),
    companyInofit: pick(context.companyInofit, ["offer", "confidence"]),
    leadInofit: pick(context.leadInofit, ["offer", "confidence"]),
    evidence: Array.isArray(context.evidence) ? context.evidence.slice(0, 8) : []
  };
}
function normalizeProposalDraft(artifact: any, context: any, draft: any) {
  const fallback = buildProposalContent(artifact, context, "");
  return {
    title: cleanText(draft?.title) || fallback.title,
    client_context: cleanText(draft?.client_context) || fallback.client_context,
    current_situation: cleanText(draft?.current_situation) || fallback.current_situation,
    business_challenge: cleanText(draft?.business_challenge) || fallback.business_challenge,
    recommended_solution: cleanText(draft?.recommended_solution) || fallback.recommended_solution,
    inofamily_approach: cleanText(draft?.inofamily_approach) || fallback.inofamily_approach,
    modules: cleanList(draft?.modules, fallback.modules),
    implementation_plan: cleanList(draft?.implementation_plan, fallback.implementation_plan),
    assumptions: cleanList(draft?.assumptions, fallback.assumptions),
    expected_outcomes: cleanList(draft?.expected_outcomes, fallback.expected_outcomes),
    next_steps: cleanText(draft?.next_steps) || fallback.next_steps
  };
}
function renderMarkdown(artifact: any, content: any) {
  if (Array.isArray(content.slides)) return [`# ${cleanText(content.title) || artifact.title}`, "", ...content.slides.flatMap((slide: any) => [`## Slide ${cleanText(slide.slide) || ""}: ${cleanText(slide.title)}`, cleanText(slide.headline), ...cleanList(slide.bullets, []).map((item: string) => `- ${item}`), cleanText(slide.speaker_note) ? `Note: ${cleanText(slide.speaker_note)}` : "", ""])].join("\n");
  return [`# ${cleanText(content.title) || artifact.title}`, "", ...Object.entries(content).filter(([key]) => key !== "title").flatMap(([key, value]) => [`## ${key.replace(/_/g, " ")}`, Array.isArray(value) ? cleanList(value, []).map((item: string) => `- ${item}`).join("\n") : cleanText(value), ""])].join("\n");
}

function checkArtifactQuality(artifact: any, contentType: "proposal" | "presentation_deck" | "sales_artifact", content: string) {
  const context = contextFor(artifact.leadId, artifact.companyId, artifact.meetingId, artifact.sourceEventId);
  const relationship = relationshipFor(artifact, context);
  const result = checkContentQuality({ contentType, entityType: "artifact", entityId: artifact.id,
    relatedContentId: artifact.currentVersionId || artifact.id,
    content, sourceFacts: { leadName: artifact.leadName, companyName: artifact.companyName, role: artifact.leadRole,
      pricingSupplied: false, hasSourceEvidence: Boolean(context.evidence?.length), confidence: relationship.confidence,
      relationshipType: relationship.relationshipType, intendedAudience: relationship.relationshipType || "" } });
  salesArtifactsRepo.update(artifact.id, { latestQualityCheckId: (result as any).id,
    qualityStatusCache: (result as any).status });
  return result;
}
function latestOrCheck(artifact: any) {
  const latest = contentQualityChecksRepo.latestForEntity("artifact", artifact.id, hashContent(artifact.markdownContent));
  if (latest) {
    salesArtifactsRepo.update(artifact.id, { latestQualityCheckId: (latest as any).id,
      qualityStatusCache: (latest as any).status });
    return latest;
  }
  return checkArtifactQuality(artifact, deckTypes.has(artifact.artifactType) ? "presentation_deck"
    : proposalTypes.has(artifact.artifactType) ? "proposal" : "sales_artifact", artifact.markdownContent);
}
function recordArtifactEvent(artifactId: number, type: string, summary: string, nextAction: string, metadata: Record<string, unknown> = {}) {
  const artifact = requireArtifact(artifactId);
  if (!artifact.leadId) return null;
  return communicationEventsRepo.create({ leadId: artifact.leadId, companyId: artifact.companyId,
    battlefieldId: artifact.battlefieldId || null, artifactId, type, channel: "internal",
    direction: "internal", status: "recorded", summary, body: "", source: "proposal_studio",
    metadata: { artifactId, artifactType: artifact.artifactType, meetingId: artifact.meetingId || null, ...metadata }, nextAction });
}
function requireArtifact(id: number) { const artifact = salesArtifactsRepo.get(id) as any; if (!artifact) throw new Error("Sales artifact not found."); return artifact; }
function requestEventType(artifact: any) { if (deckTypes.has(artifact.artifactType)) return "presentation_requested"; if (artifact.artifactType === "technical_scope_draft") return "scope_required"; return "proposal_requested"; }
function labelEvent(type: string) { return type.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function labelArtifactType(type: string) { return labelEvent(type); }
function suggestedType(type: string) { if (type.includes("presentation") || type === "executive_deck_needed") return "meeting_proposal"; if (type === "scope_required") return "scope_outline"; return "meeting_proposal"; }
function sectionGoal(title: string, artifact: any, context: any, userNotes: string) { return compact(`${title} for ${context.company?.name || artifact.companyName || "the account"}: ${artifact.objective}. ${userNotes}`, 260); }
function compact(value: unknown, max = 220) { const text = String(value || "").replace(/\s+/g, " ").trim(); return text.length > max ? `${text.slice(0, max - 3)}...` : text; }
function cleanText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).replace(/\s+/g, " ").trim();
  if (Array.isArray(value)) return cleanList(value, []).join("; ");
  return "";
}
function cleanList(value: unknown, fallback: string[]): string[] {
  const source = Array.isArray(value) ? value : [];
  const items: string[] = source.map(cleanText).filter(Boolean);
  return items.length ? items : fallback;
}
function pick(source: any, keys: string[]) {
  if (!source || typeof source !== "object") return null;
  return Object.fromEntries(keys.map((key) => [key, cleanText(source[key])]).filter(([, value]) => Boolean(value)));
}
function safeFilename(value: string) { return String(value || "inolead-artifact.md").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").slice(0, 120) || "inolead-artifact.md"; }
function parseJson(value: string, fallback: any = {}) { try { return JSON.parse(value || ""); } catch { return fallback; } }
function googleArtifactAvailability() { return { docsAvailable: false, slidesAvailable: false, reason: "Google Drive/Docs/Slides artifact creation is not configured in the current local source." }; }
function normalizeRelationship(value: unknown): OutreachRelationshipType | "" { return value === "CUSTOMER" || value === "SALES_PARTNER" || value === "INVESTOR" || value === "STRATEGIC_ADVISOR" ? value : ""; }
function relationshipFor(artifact: any, context: any) {
  const explicit = normalizeRelationship(artifact.metadata?.relationshipType);
  if (explicit) return { relationshipType: explicit, confidence: "high" as const, evidence: "Selected for this artifact." };
  return classifyOutreachRelationship({ relationshipType: explicit, lead: context.lead, fit: { inofitOffer: context.leadInofit, companyInofitOffer: context.companyInofit }, b3: context.company });
}
function assertArtifactRelationship(type: string, relationship: OutreachRelationshipType | null) {
  const allowed: Record<string, OutreachRelationshipType[]> = {
    customer_system_fit_plan: ["CUSTOMER"], client_solution_fit_note: ["SALES_PARTNER"], partner_opportunity_map: ["SALES_PARTNER"],
    investment_growth_brief: ["INVESTOR"], portfolio_systems_opportunity_map: ["INVESTOR"],
    meeting_proposal: ["CUSTOMER", "SALES_PARTNER", "INVESTOR", "STRATEGIC_ADVISOR"], scope_outline: ["CUSTOMER", "SALES_PARTNER", "INVESTOR", "STRATEGIC_ADVISOR"], follow_up_summary: ["CUSTOMER", "SALES_PARTNER", "INVESTOR", "STRATEGIC_ADVISOR"]
  };
  if (allowed[type] && (!relationship || !allowed[type].includes(relationship))) throw new Error("Select a relationship type that matches this artifact before generating the draft.");
}
function lifecycleForLead(leadId: number) {
  const lead = db.prepare(`SELECT id, phone, email, linkedin_url AS linkedinUrl, platform, msg,
    date_msg_sent AS dateMsgSent, date_to_followup AS dateToFollowup, answer, status
    FROM leads WHERE id=?`).get(leadId) as any;
  const events = communicationEventsRepo.listForLead(leadId) as any[];
  return deriveEngagementLifecycle(lead || { id: leadId }, events);
}
