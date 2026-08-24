import fs from "node:fs";
import { Router } from "express";
import { db } from "../db";
import { leadIdSchema, parseBody } from "../schemas";
import {
  analyzeLead,
  generateB3Automation,
  generateOpportunityAutomation,
  generateSelectedOutreachAutomation,
  researchExistingLeadAutomation,
  researchLeadAutomation
} from "../services/ai/aiClient";
import { duplicateService } from "../services/duplicate.service";
import { getLead, updateLead } from "../services/leads.service";
import { extractPdfText, pdfUpload } from "../services/pdf.service";
import { parsePdfLead } from "../pdfBatch";
import { asyncRoute } from "../utils/asyncRoute";
import { b3ProfilesRepo } from "../db/repositories/b3Profiles.repo";
import { inofitOffersRepo } from "../db/repositories/inofitOffers.repo";
import { companyMatchingService } from "../services/companyMatching.service";
import { researchPdfCompanyAware, runAccountAutomationFromPdf } from "../services/accountAutomation.service";
import { automationRunsRepo } from "../db/repositories/automationRuns.repo";
import { companiesRepo } from "../db/repositories/companies.repo";
import { refreshCompanyBriefSet, refreshLeadBriefSet } from "../services/briefs/briefRefresh.service";
import { pdfBatchIntakeService } from "../services/pdfBatchIntake.service";

export const automationRouter = Router();

automationRouter.post("/automation/pdf-batch", pdfUpload.array("pdfs", 20), (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  if (!files.length) return res.status(400).json({ error: "Choose at least one PDF file." });
  res.json(pdfBatchIntakeService.create(files));
});
automationRouter.get("/automation/pdf-batch/:id", (req, res) => {
  const batch = pdfBatchIntakeService.get(Number(req.params.id));
  if (!batch) return res.status(404).json({ error: "PDF batch not found." });
  res.json(batch);
});
automationRouter.delete("/automation/pdf-batch/:id/items/:itemId", (req, res) => {
  res.json(pdfBatchIntakeService.remove(Number(req.params.id), req.params.itemId));
});
automationRouter.post("/automation/pdf-batch/:id/start", (req, res) => {
  res.json(pdfBatchIntakeService.start(Number(req.params.id)));
});
automationRouter.post("/automation/pdf-batch/:id/items/:itemId/retry", (req, res) => {
  res.json(pdfBatchIntakeService.retry(Number(req.params.id), req.params.itemId));
});
automationRouter.post("/automation/pdf-batch/:id/items/:itemId/skip", (req, res) => {
  res.json(pdfBatchIntakeService.skip(Number(req.params.id), req.params.itemId));
});
automationRouter.post("/automation/pdf-batch/:id/items/:itemId/apply", (req, res) => {
  res.json(pdfBatchIntakeService.apply(Number(req.params.id), req.params.itemId, req.body));
});

automationRouter.post("/ai/analyze-lead", asyncRoute(async (req, res) => res.json(await analyzeLead(String(req.body.text || "")))));
automationRouter.get("/automation/drafts", (req, res) => {
  res.json({ drafts: automationRunsRepo.listDrafts(Number(req.query.limit || 20)) });
});
automationRouter.post("/automation/drafts", (req, res) => {
  const snapshot = safeDraftSnapshot(req.body?.snapshot);
  const runId = automationRunsRepo.createDraft({
    leadId: numberOrNull(req.body?.leadId ?? snapshot.selectedLeadId),
    companyId: numberOrNull(req.body?.companyId),
    opportunityId: numberOrNull(req.body?.opportunityId),
    snapshot
  });
  res.json(automationRunsRepo.get(runId));
});
automationRouter.put("/automation/drafts/:id", (req, res) => {
  const id = Number(req.params.id);
  const snapshot = safeDraftSnapshot(req.body?.snapshot);
  const updated = automationRunsRepo.updateDraft(id, {
    leadId: numberOrNull(req.body?.leadId ?? snapshot.selectedLeadId),
    companyId: numberOrNull(req.body?.companyId),
    opportunityId: numberOrNull(req.body?.opportunityId),
    snapshot
  });
  if (!updated) return res.status(404).json({ error: "Draft automation run not found." });
  res.json(automationRunsRepo.get(id));
});
automationRouter.post("/automation/drafts/:id/discard", (req, res) => {
  const discarded = automationRunsRepo.discardDraft(Number(req.params.id));
  if (!discarded) return res.status(404).json({ error: "Draft automation run not found." });
  res.json({ ok: true });
});
automationRouter.get("/automation/runs/:id", (req, res) => {
  const run = automationRunsRepo.get(Number(req.params.id));
  if (!run) return res.status(404).json({ error: "Automation run not found." });
  res.json(run);
});
automationRouter.post("/automation/research-from-pdf", pdfUpload.single("pdf"), asyncRoute(async (req, res) => {
  if (!req.file) throw new Error("No PDF file was uploaded.");
  const runId = automationRunsRepo.start({ runType: "staged_account_lead_pdf" });
  try {
    const pdfText = await extractPdfText(req.file.path);
    const result = await researchPdfCompanyAware(pdfText);
    for (const item of result.stages) automationRunsRepo.progress(runId, item, item.warnings);
    result.research.automationRunId = runId;
    result.research.sourcePdfText = pdfText;
    res.json({ pdfText, research: result.research, companyMatch: result.companyMatch, stages: result.stages });
  } catch (error) {
    automationRunsRepo.fail(runId, { stages: [], warnings: [], error });
    throw error;
  } finally {
    fs.rm(req.file.path, { force: true }, () => undefined);
  }
}));
automationRouter.post("/automation/run-from-pdf", pdfUpload.single("pdf"), asyncRoute(async (req, res) => {
  if (!req.file) throw new Error("No PDF file was uploaded.");
  try {
    const pdfText = await extractPdfText(req.file.path);
    res.json(await runAccountAutomationFromPdf(pdfText));
  } finally {
    fs.rm(req.file.path, { force: true }, () => undefined);
  }
}));
automationRouter.post("/automation/check-pdf-duplicate", pdfUpload.single("pdf"), asyncRoute(async (req, res) => {
  if (!req.file) throw new Error("No PDF file was uploaded.");
  try {
    const parsed = await parsePdfLead(req.file.path);
    const candidate = {
      name: parsed.name, linkedinUrl: parsed.linkedinUrl, webAddress: parsed.linkedinUrl,
      email: parsed.email, phone: parsed.phone, company: parsed.company,
      jobTitle: parsed.jobTitle, location: parsed.location
    };
    const duplicates = duplicateService.find(candidate as any);
    res.json({ duplicate: Boolean(duplicates.length), duplicates, parsed: candidate });
  } finally {
    fs.rm(req.file.path, { force: true }, () => undefined);
  }
}));
automationRouter.post("/automation/research-from-lead", asyncRoute(async (req, res) => {
  const input = parseBody(leadIdSchema, req.body);
  const lead = input.leadId ? getLead(Number(input.leadId)) : input.lead;
  if (!lead) throw new Error("Lead not found.");
  const research = await researchExistingLeadAutomation(lead);
  const identity = { ...(lead as any), ...(research.lead || {}) };
  const companyMatch = input.leadId
    ? companyMatchingService.applyToLead(Number(input.leadId), {
      companyName: identity.company, email: identity.email, country: identity.location,
      roleTitle: identity.jobTitle, source: "existing_lead_automation"
    })
    : companyMatchingService.match({ companyName: identity.company, email: identity.email, country: identity.location });
  if (input.leadId) refreshAutomationBriefsSafely(Number(input.leadId));
  res.json({ ...research, companyMatch });
}));
automationRouter.post("/automation/b3", asyncRoute(async (req, res) => {
  const match = req.body?.research?.companyMatch;
  const runId = Number(req.body?.research?.automationRunId || 0);
  if (match?.decision === "pending_confirmation" || match?.decision === "unassigned") {
    const reason = match.decision === "pending_confirmation"
      ? "Company match requires confirmation before company B3 generation."
      : "Company not safely identified. B3 was not generated.";
    const automationStage = { stage: "company_b3", status: match.decision === "pending_confirmation" ? "pending_confirmation" : "skipped", reason, warnings: [reason], created_entity_ids: [], reused_entity_ids: [] };
    if (runId) automationRunsRepo.progress(runId, automationStage, [reason]);
    return res.json({ b3Snapshot: "", b3Card: "", confidence: "", evidenceLimitations: reason, automationStage });
  }
  const companyId = Number(match?.company?.id || 0);
  if (companyId) {
    const existing = b3ProfilesRepo.getByCompany(companyId) as any;
    if (existing && (existing.snapshot || existing.card)) {
      const automationStage = { stage: "company_b3", status: "reused", reason: "Existing active company B3 reused.", warnings: [], created_entity_ids: [], reused_entity_ids: [existing.id] };
      if (runId) automationRunsRepo.progress(runId, automationStage);
      return res.json({ b3Snapshot: existing.snapshot, b3Card: existing.card, confidence: existing.confidence,
        evidenceLimitations: existing.evidence_limitations || "", reused: true,
        automationStage });
    }
  }
  const generated = await generateB3Automation(req.body);
  const automationStage = { stage: "company_b3", status: "generated", reason: "Generated company B3.", warnings: [], created_entity_ids: [], reused_entity_ids: [] };
  if (runId) automationRunsRepo.progress(runId, automationStage);
  res.json({ ...generated, automationStage });
}));
automationRouter.post("/automation/opportunities", asyncRoute(async (req, res) => {
  const output = await generateOpportunityAutomation(req.body);
  const match = req.body?.research?.companyMatch;
  let companyInofitOffer = "";
  let companyInofitStatus: "generated" | "reused" | "skipped" = "skipped";
  if (match?.decision === "auto_link" && match?.company?.id) {
    const companyId = Number(match.company.id);
    const existing = inofitOffersRepo.getCompany(companyId);
    if (existing?.offer) {
      companyInofitOffer = existing.offer;
      companyInofitStatus = "reused";
    } else {
      const companyFit = await generateOpportunityAutomation({ scope: "company", company: companiesRepo.get(companyId), b3: req.body?.b3 });
      companyInofitOffer = companyFit.inofitOffer || "";
      inofitOffersRepo.upsertCompany(companyId, companyInofitOffer, companyFit.confidence || "");
      companyInofitStatus = "generated";
    }
  } else if (match?.decision === "create_new") {
    const companyFit = await generateOpportunityAutomation({ scope: "company", companyIdentity: req.body?.research?.lead, b3: req.body?.b3 });
    companyInofitOffer = companyFit.inofitOffer || "";
    companyInofitStatus = "generated";
  }
  const runId = Number(req.body?.research?.automationRunId || 0);
  if (runId) {
    automationRunsRepo.progress(runId, { stage: "company_inofit", status: companyInofitStatus,
      reason: companyInofitStatus === "reused" ? "Existing Company InoFit reused." : companyInofitStatus === "generated" ? "Generated Company InoFit." : "Company InoFit skipped until company confirmation.",
      warnings: [], created_entity_ids: [], reused_entity_ids: [] });
    automationRunsRepo.progress(runId, { stage: "lead_entry_inofit", status: "generated", reason: "Generated lead entry collaboration fit.", warnings: [], created_entity_ids: [], reused_entity_ids: [] });
  }
  res.json({ ...output, companyInofitOffer, companyInofitStatus });
}));
automationRouter.post("/automation/outreach", asyncRoute(async (req, res) => {
  const output = await generateSelectedOutreachAutomation(req.body);
  const runId = Number(req.body?.research?.automationRunId || 0);
  if (runId) automationRunsRepo.progress(runId, { stage: "outreach", status: output.relationshipReviewRequired ? "needs_review" : "generated",
    reason: output.relationshipReviewRequired ? output.relationshipReviewMessage : "Generated outreach message.",
    warnings: output.relationshipReviewRequired ? [output.relationshipReviewMessage] : [], created_entity_ids: [], reused_entity_ids: [] });
  res.json(output);
}));

automationRouter.post("/leads/:id/build-p3", asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const lead = getLead(id) as any;
  if (!lead) throw new Error("Lead not found.");
  const source = db.prepare("SELECT pdf_text FROM lead_pdf_sources WHERE lead_id = ?").get(id) as any;
  const research = source?.pdf_text ? await researchLeadAutomation(source.pdf_text) : await researchExistingLeadAutomation(lead);
  const base = research.lead || {};
  const updated = updateLead(id, {
    ...lead,
    name: base.name || lead.name,
    linkedinUrl: base.linkedinUrl || lead.linkedinUrl,
    webAddress: base.linkedinUrl || lead.webAddress,
    email: base.email || lead.email,
    phone: base.phone || lead.phone,
    company: base.company || lead.company,
    jobTitle: base.jobTitle || lead.jobTitle,
    location: base.location || lead.location,
    contactCategory: base.contactCategory || lead.contactCategory,
    messageType: base.messageType || lead.messageType,
    platform: base.platform || lead.platform,
    priorityScore: base.priorityScore || lead.priorityScore,
    priorityLevel: base.priorityLevel || lead.priorityLevel,
    priorityAction: base.priorityAction || lead.priorityAction,
    p3Snapshot: research.p3Snapshot || lead.p3Snapshot,
    p3Card: research.p3Card || lead.p3Card,
    confidence: research.confidence || lead.confidence,
    evidenceLimitations: research.evidenceLimitations || lead.evidenceLimitations
  });
  refreshAutomationBriefsSafely(id);
  res.json({ lead: updated, research });
}));

automationRouter.post("/leads/:id/build-b3", asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const lead = getLead(id) as any;
  if (!lead) throw new Error("Lead not found.");
  const source = db.prepare("SELECT pdf_text FROM lead_pdf_sources WHERE lead_id = ?").get(id) as any;
  const research = { lead, p3Snapshot: lead.p3Snapshot || "", p3Card: lead.p3Card || "", confidence: lead.confidence || "", evidenceLimitations: lead.evidenceLimitations || "" };
  const b3 = await generateB3Automation({ research, pdfText: source?.pdf_text || "" });
  db.prepare(`INSERT INTO b3_analysis (lead_id, snapshot, card, confidence) VALUES (?, ?, ?, ?)
    ON CONFLICT(lead_id) DO UPDATE SET snapshot=excluded.snapshot, card=excluded.card, confidence=excluded.confidence, updated_at=CURRENT_TIMESTAMP`)
    .run(id, b3.b3Snapshot || "", b3.b3Card || "", b3.confidence || "");
  if (lead.primaryCompanyId) {
    b3ProfilesRepo.upsert(lead.primaryCompanyId, {
      snapshot: b3.b3Snapshot,
      card: b3.b3Card,
      confidence: b3.confidence,
      evidenceLimitations: b3.evidenceLimitations,
      sourceLeadId: id
    });
  }
  refreshAutomationBriefsSafely(id, lead.primaryCompanyId || null);
  res.json({ lead: getLead(id), b3 });
}));

automationRouter.post("/leads/:id/build-inofit", asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const lead = getLead(id) as any;
  if (!lead) throw new Error("Lead not found.");
  const source = db.prepare("SELECT pdf_text FROM lead_pdf_sources WHERE lead_id = ?").get(id) as any;
  const research = { lead, p3Snapshot: lead.p3Snapshot || "", p3Card: lead.p3Card || "", confidence: lead.confidence || "", evidenceLimitations: lead.evidenceLimitations || "" };
  let b3: any = { b3Snapshot: lead.b3Snapshot || "", b3Card: lead.b3Card || "", businessContext: lead.priorityAction || "", possibleBottlenecks: [], needHypotheses: [], confidence: lead.confidence || "", evidenceLimitations: lead.evidenceLimitations || "" };
  if (!b3.b3Snapshot && !b3.b3Card) {
    b3 = await generateB3Automation({ research, pdfText: source?.pdf_text || "" });
    db.prepare(`INSERT INTO b3_analysis (lead_id, snapshot, card, confidence) VALUES (?, ?, ?, ?)
      ON CONFLICT(lead_id) DO UPDATE SET snapshot=excluded.snapshot, card=excluded.card, confidence=excluded.confidence, updated_at=CURRENT_TIMESTAMP`)
      .run(id, b3.b3Snapshot || "", b3.b3Card || "", b3.confidence || "");
    if (lead.primaryCompanyId) {
      b3ProfilesRepo.upsert(lead.primaryCompanyId, {
        snapshot: b3.b3Snapshot,
        card: b3.b3Card,
        confidence: b3.confidence,
        evidenceLimitations: b3.evidenceLimitations,
        sourceLeadId: id
      });
    }
  }
  const fit = await generateOpportunityAutomation({ research, b3, pdfText: source?.pdf_text || "" });
  const leadEntryWrite = inofitOffersRepo.upsertLeadEntry(id, lead.primaryCompanyId || null,
    fit.inofitOffer || "", fit.confidence || "");
  if (!leadEntryWrite.governedCurrentPreserved) {
    db.prepare("UPDATE leads SET priority_action = COALESCE(NULLIF(?, ''), priority_action), sync_status = 'dirty', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(fit.inofitOffer || "", id);
    db.prepare(`INSERT INTO inofit_offers_legacy (lead_id, offer) VALUES (?, ?)
      ON CONFLICT(lead_id) DO UPDATE SET offer=excluded.offer, updated_at=CURRENT_TIMESTAMP`).run(id, fit.inofitOffer || "");
  }
  refreshAutomationBriefsSafely(id, lead.primaryCompanyId || null);
  res.json({ lead: getLead(id), fit, leadEntryInoFit: {
    status: leadEntryWrite.governedCurrentPreserved ? "pending_confirmation" : "persisted",
    governedCurrentPreserved: leadEntryWrite.governedCurrentPreserved,
    explicitAdoptionRequired: leadEntryWrite.governedCurrentPreserved
  } });
}));

function refreshAutomationBriefsSafely(leadId: number, companyId?: number | null) {
  try {
    refreshLeadBriefSet(leadId);
    if (companyId) refreshCompanyBriefSet(companyId);
  } catch (error) {
    console.warn(`Decision brief refresh failed for automation lead ${leadId}:`, error);
  }
}

function numberOrNull(value: unknown) {
  const next = Number(value || 0);
  return Number.isFinite(next) && next > 0 ? next : null;
}

function safeDraftSnapshot(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const allowed = [
    "inputMode", "currentStep", "selectedLeadId", "selectedOpportunityId", "fileName",
    "fileSize", "duplicate", "sourceLead", "research", "b3", "fit", "outreach",
    "manualLead", "savedLead", "overwriteConfirmed", "reviewStatus", "newBattlefield"
  ];
  return Object.fromEntries(allowed.map((key) => [key, source[key]]).filter(([, item]) => item !== undefined));
}
