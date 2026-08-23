import { Router } from "express";
import { getSetting } from "../db/repositories/settings.repo";
import { leadInputSchema, markRepliedSchema, parseBody } from "../schemas";
import { duplicateService } from "../services/duplicate.service";
import { archiveLead, markReplied, markSent, restoreLead } from "../services/lifecycle.service";
import { createLead, getLead, listLeads, updateLead } from "../services/leads.service";
import { pushSheets } from "../services/google/googleSheets.service";
import { asyncRoute } from "../utils/asyncRoute";
import { automationRunsRepo } from "../db/repositories/automationRuns.repo";
import { sourceEvidenceRepo } from "../db/repositories/sourceEvidence.repo";
import { opportunitiesRepo } from "../db/repositories/opportunities.repo";
import { inofitOffersRepo } from "../db/repositories/inofitOffers.repo";
import { refreshLeadBriefSet } from "../services/briefs/briefRefresh.service";
import { db } from "../db";

export const leadsRouter = Router();

leadsRouter.get("/leads", (req, res) => {
  const view = String(req.query.view || "");
  if (view === "not-sent") return res.json(listLeads("WHERE l.date_msg_sent = '' AND l.status != 'archived'"));
  if (view === "archived") return res.json(listLeads("WHERE l.status = 'archived'"));
  res.json(listLeads());
});

leadsRouter.get("/leads-operational-context", (_req, res) => {
  res.json(db.prepare(`WITH company_truth AS (
    SELECT l.id,
      CASE
        WHEN EXISTS (SELECT 1 FROM company_match_candidates mc
          WHERE mc.lead_id=l.id AND mc.status IN ('pending', 'needs_review'))
          OR lower(trim(COALESCE(l.company_match_status, ''))) IN
            ('pending', 'pending_confirmation', 'medium', 'medium_confidence', 'needs_review', 'review_required')
          THEN 'pending_match'
        WHEN c.id IS NOT NULL AND trim(COALESCE(c.name, '')) != ''
          AND lower(trim(COALESCE(l.company_match_status, ''))) IN
            ('accepted', 'confirmed', 'high_confidence', 'matched', 'created_new_company')
          THEN 'confirmed'
        WHEN c.id IS NOT NULL AND trim(COALESCE(c.name, '')) != ''
          THEN 'linked_unverified'
        WHEN trim(COALESCE(l.company, '')) != ''
          OR EXISTS (SELECT 1 FROM company_match_candidates mc
            WHERE mc.lead_id=l.id AND mc.status='accepted')
          THEN 'pending_match'
        ELSE 'missing'
      END AS truth_status,
      CASE
        WHEN EXISTS (SELECT 1 FROM company_match_candidates mc
          WHERE mc.lead_id=l.id AND mc.status IN ('pending', 'needs_review'))
          THEN 'An unresolved company match candidate needs review.'
        WHEN lower(trim(COALESCE(l.company_match_status, ''))) IN
          ('pending', 'pending_confirmation', 'medium', 'medium_confidence', 'needs_review', 'review_required')
          THEN 'The company match workflow is awaiting confirmation.'
        WHEN c.id IS NOT NULL AND trim(COALESCE(c.name, '')) != ''
          AND lower(trim(COALESCE(l.company_match_status, ''))) IN
            ('accepted', 'confirmed', 'high_confidence', 'matched', 'created_new_company')
          THEN 'The lead is linked through a confirmed company match.'
        WHEN c.id IS NOT NULL AND trim(COALESCE(c.name, '')) != ''
          THEN 'A readable company is linked, but the legacy link has not been verified.'
        WHEN trim(COALESCE(l.company, '')) != ''
          THEN 'A company name exists but has not been linked to an account.'
        WHEN EXISTS (SELECT 1 FROM company_match_candidates mc
          WHERE mc.lead_id=l.id AND mc.status='accepted')
          THEN 'An accepted candidate exists but the primary company link is missing.'
        ELSE 'No linked company or reliable company match is available.'
      END AS truth_reason
    FROM leads l
    LEFT JOIN companies c ON c.id=l.primary_company_id
  )
  SELECT l.id AS leadId,
    (SELECT COUNT(*) FROM source_evidence s WHERE s.lead_id=l.id) AS sourceEvidenceCount,
    CASE WHEN l.primary_company_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM b3_profiles b WHERE b.company_id=l.primary_company_id AND b.status='active'
    ) THEN 1 ELSE 0 END AS companyHasB3,
    CASE WHEN l.primary_company_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM inofit_offers f WHERE f.company_id=l.primary_company_id AND f.scope_type='company' AND f.status='active'
    ) THEN 1 ELSE 0 END AS companyHasInofit,
    CASE WHEN EXISTS (
      SELECT 1 FROM decision_briefs d WHERE d.entity_type='lead' AND d.entity_id=l.id
      AND d.brief_type='lead_decision' AND d.status='active' AND trim(d.source_hash)!=''
    ) THEN 1 ELSE 0 END AS decisionBriefReady,
    ct.truth_status AS companyTruthStatus,
    ct.truth_reason AS companyTruthReason
    FROM leads l
    JOIN company_truth ct ON ct.id=l.id
    ORDER BY l.id`).all());
});

leadsRouter.post("/leads", asyncRoute(async (req, res) => {
  const input = parseBody(leadInputSchema, req.body);
  const duplicates = duplicateService.find(input);
  const lead = createLead(input);
  completeStagedAutomation(input, lead as any);
  refreshBriefsSafely(Number((lead as any).id));
  if (getSetting("syncMode") === "auto") await pushSheets();
  res.status(201).json({ lead, duplicates });
}));

leadsRouter.post("/leads/duplicates", (req, res) => {
  res.json({ duplicates: duplicateService.find(parseBody(leadInputSchema, req.body)) });
});

leadsRouter.get("/leads/:id", (req, res) => {
  const lead = getLead(Number(req.params.id));
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  res.json(lead);
});

leadsRouter.get("/leads/:id/source-evidence", (req, res) => {
  res.json(db.prepare(`SELECT id, source_type, title, url, excerpt, confidence, created_at
    FROM source_evidence WHERE lead_id=? ORDER BY created_at DESC, id DESC`).all(Number(req.params.id)));
});

leadsRouter.put("/leads/:id", asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const input = parseBody(leadInputSchema, req.body);
  const duplicates = duplicateService.find(input, id);
  const lead = updateLead(id, input);
  completeStagedAutomation(input, lead as any);
  refreshBriefsSafely(id);
  if (getSetting("syncMode") === "auto") await pushSheets();
  res.json({ lead, duplicates });
}));

leadsRouter.post("/leads/:id/mark-sent", asyncRoute(async (req, res) => {
  const lead = markSent(Number(req.params.id));
  refreshBriefsSafely(Number(req.params.id));
  if (getSetting("syncMode") === "auto") await pushSheets();
  res.json(lead);
}));

leadsRouter.post("/leads/:id/mark-replied", asyncRoute(async (req, res) => {
  const input = parseBody(markRepliedSchema, req.body);
  const lead = markReplied(Number(req.params.id), input.answer || "replied");
  refreshBriefsSafely(Number(req.params.id));
  if (getSetting("syncMode") === "auto") await pushSheets();
  res.json(lead);
}));

leadsRouter.post("/leads/:id/archive", asyncRoute(async (req, res) => {
  const lead = archiveLead(Number(req.params.id));
  refreshBriefsSafely(Number(req.params.id));
  if (getSetting("syncMode") === "auto") await pushSheets();
  res.json(lead);
}));

leadsRouter.post("/leads/:id/restore", asyncRoute(async (req, res) => {
  const lead = restoreLead(Number(req.params.id));
  refreshBriefsSafely(Number(req.params.id));
  if (getSetting("syncMode") === "auto") await pushSheets();
  res.json(lead);
}));

function completeStagedAutomation(input: any, lead: any) {
  const runId = Number(input.automationRunId || 0);
  if (!runId || !lead?.id) return;
  const common = { leadId: lead.id, companyId: lead.primaryCompanyId || null };
  if (input.automationSourceText) sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "pdf_extracted_text", title: "Imported lead PDF", excerpt: input.automationSourceText, confidence: "high" });
  sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "lead_identity", title: "Extracted lead identity", excerpt: JSON.stringify({ name: lead.name, jobTitle: lead.jobTitle, email: lead.email, phone: lead.phone }), confidence: lead.confidence || "" });
  sourceEvidenceRepo.create({ scopeType: lead.primaryCompanyId ? "company" : "lead", ...common, sourceType: "company_identity", title: "Extracted company identity", excerpt: JSON.stringify({ company: lead.company, location: lead.location }), confidence: lead.primaryCompanyId ? "high" : "low" });
  sourceEvidenceRepo.create({ scopeType: lead.primaryCompanyId ? "company" : "lead", ...common, sourceType: "company_match", title: "Company match result", excerpt: lead.companyMatchStatus || "unknown", confidence: lead.primaryCompanyId ? "high" : "low" });
  if (input.p3Snapshot || input.p3Card) sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "p3_evidence", title: "Generated P3", excerpt: input.p3Snapshot || input.p3Card, confidence: input.confidence || "" });
  if (lead.primaryCompanyId && (input.b3Snapshot || input.b3Card)) sourceEvidenceRepo.create({ scopeType: "company", ...common, sourceType: "b3_evidence", title: "Generated company B3", excerpt: input.b3Snapshot || input.b3Card, confidence: input.confidence || "" });
  if (input.inofitOffer) sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "inofit_evidence", title: "Generated Lead Entry InoFit", excerpt: input.inofitOffer, confidence: input.confidence || "" });
  if (lead.primaryCompanyId && input.companyInofitOffer) sourceEvidenceRepo.create({ scopeType: "company", ...common, sourceType: "inofit_evidence", title: "Generated Company InoFit", excerpt: input.companyInofitOffer, confidence: input.confidence || "" });
  if (input.msg) sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "outreach_evidence", title: "Generated outreach", excerpt: input.outreachInternalNote || "Outreach generated from P3 and available company context.", confidence: input.confidence || "" });
  const opportunityDraft = input.opportunityDraft;
  if (lead.primaryCompanyId && opportunityDraft?.title && Number(opportunityDraft.score || 0) >= 70) {
    let opportunity = opportunitiesRepo.findOpenByCompanyAndTitle(lead.primaryCompanyId, String(opportunityDraft.title));
    if (!opportunity) opportunity = opportunitiesRepo.create({
      companyId: lead.primaryCompanyId,
      title: String(opportunityDraft.title),
      description: String(opportunityDraft.whyFit || ""),
      confidence: input.confidence || ""
    });
    opportunitiesRepo.linkLead(Number(opportunity.id), lead.id, "entry_contact", true);
    const inofitWrite=inofitOffersRepo.upsertOpportunity(Number(opportunity.id), String(opportunityDraft.firstScope || input.inofitOffer || ""), input.confidence || "");
    if(!inofitWrite.governedCurrentPreserved)sourceEvidenceRepo.create({ scopeType: "opportunity", ...common, opportunityId: Number(opportunity.id), sourceType: "inofit_evidence", title: "Generated Opportunity InoFit", excerpt: String(opportunityDraft.firstScope || input.inofitOffer || ""), confidence: input.confidence || "" });
    automationRunsRepo.progress(runId,{stage:"opportunity_inofit",status:inofitWrite.governedCurrentPreserved?"pending_confirmation":"generated",
      reason:inofitWrite.governedCurrentPreserved?"Governed Opportunity InoFit was preserved. Explicit reviewed adoption is required to create a new Version.":"Saved qualified opportunity and scoped InoFit.",
      warnings:[],created_entity_ids:inofitWrite.governedCurrentPreserved?[]:[Number(opportunity.id)],reused_entity_ids:inofitWrite.governedCurrentPreserved?[Number(opportunity.id)]:[]});
  } else {
    automationRunsRepo.progress(runId, { stage: "opportunity_inofit", status: "skipped", reason: "Opportunity evidence or score was not sufficient.", warnings: [], created_entity_ids: [], reused_entity_ids: [] });
  }
  automationRunsRepo.progress(runId, { stage: "save_lead", status: "generated", reason: "Saved lead and account intelligence.", warnings: [], created_entity_ids: [lead.id], reused_entity_ids: [] });
  automationRunsRepo.completeStaged(runId, lead.id, lead.primaryCompanyId || null);
}

function refreshBriefsSafely(leadId: number) {
  try {
    refreshLeadBriefSet(leadId);
  } catch (error) {
    console.warn(`Decision brief refresh failed for lead ${leadId}:`, error);
  }
}
