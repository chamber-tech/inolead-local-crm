import { db } from "../db";
import { automationRunsRepo } from "../db/repositories/automationRuns.repo";
import { b3ProfilesRepo } from "../db/repositories/b3Profiles.repo";
import { companiesRepo } from "../db/repositories/companies.repo";
import { inofitOffersRepo } from "../db/repositories/inofitOffers.repo";
import { opportunitiesRepo } from "../db/repositories/opportunities.repo";
import { sourceEvidenceRepo } from "../db/repositories/sourceEvidence.repo";
import { createLead, getLead, updateLead } from "./leads.service";
import {
  generateB3Automation,
  generateOpportunityAutomation,
  generateSelectedOutreachAutomation,
  researchLeadAutomation
} from "./ai/aiClient";
import { companyMatchingService, type CompanyMatchResult } from "./companyMatching.service";
import { refreshCompanyBriefSet, refreshLeadBriefSet } from "./briefs/briefRefresh.service";

export type AutomationStageStatus = "generated" | "reused" | "skipped" | "failed" | "pending_confirmation";
export type AutomationStage = {
  stage: string;
  status: AutomationStageStatus;
  reason: string;
  warnings: string[];
  created_entity_ids: number[];
  reused_entity_ids: number[];
};

export async function researchPdfCompanyAware(pdfText: string) {
  const research = await researchLeadAutomation(pdfText);
  const identity = research.lead || {};
  const companyMatch = companyMatchingService.match({
    companyName: identity.company,
    email: identity.email,
    country: identity.location
  });
  const stages: AutomationStage[] = [
    stage("extract_pdf", "generated", `Extracted ${pdfText.length} characters from PDF.`),
    stage("extract_lead_identity", "generated", identity.name ? `Identified ${identity.name}.` : "Lead identity is incomplete."),
    stage("extract_company_identity", identity.company ? "generated" : "skipped", identity.company ? `Identified ${identity.company}.` : "No reliable company identity found."),
    matchStage(companyMatch)
  ];
  return { research: { ...research, companyMatch, automationStages: stages }, companyMatch, stages };
}

export async function runAccountAutomationFromPdf(pdfText: string) {
  const runId = automationRunsRepo.start({ runType: "account_lead_pdf" });
  const stages: AutomationStage[] = [];
  const warnings: string[] = [];
  let leadId: number | null = null;
  let companyId: number | null = null;
  let opportunityId: number | null = null;

  try {
    stages.push(stage("extract_pdf", "generated", `Extracted ${pdfText.length} characters from PDF.`));
    const research = await researchLeadAutomation(pdfText);
    const identity = research.lead || {};
    stages.push(stage("extract_lead_identity", identity.name ? "generated" : "failed", identity.name ? `Identified ${identity.name}.` : "Lead name was not identified."));
    if (!identity.name) throw new Error("Lead identity could not be safely extracted from PDF.");
    stages.push(stage("generate_p3", "generated", "Generated lead-level P3 from professional evidence."));

    const initialMatch = companyMatchingService.match({ companyName: identity.company, email: identity.email, country: identity.location });
    stages.push(stage("extract_company_identity", identity.company ? "generated" : "skipped", identity.company ? `Identified ${identity.company}.` : "No reliable company identity found."));
    stages.push(matchStage(initialMatch));

    const existing = findExactLead(identity);
    const leadInput = {
      ...(existing || {}),
      name: identity.name,
      linkedinUrl: identity.linkedinUrl || existing?.linkedinUrl || "",
      webAddress: identity.linkedinUrl || existing?.webAddress || "",
      email: identity.email || existing?.email || "",
      phone: identity.phone || existing?.phone || "",
      company: identity.company || existing?.company || "",
      jobTitle: identity.jobTitle || existing?.jobTitle || "",
      location: identity.location || existing?.location || "",
      contactCategory: identity.contactCategory || existing?.contactCategory || "",
      messageType: identity.messageType || existing?.messageType || "",
      platform: identity.platform || existing?.platform || "LinkedIn",
      priorityScore: identity.priorityScore || existing?.priorityScore || 0,
      priorityLevel: identity.priorityLevel || existing?.priorityLevel || "",
      priorityAction: identity.priorityAction || existing?.priorityAction || "",
      p3Snapshot: research.p3Snapshot || existing?.p3Snapshot || "",
      p3Card: research.p3Card || existing?.p3Card || "",
      confidence: research.confidence || existing?.confidence || "",
      evidenceLimitations: research.evidenceLimitations || existing?.evidenceLimitations || ""
    };
    const saved = existing?.id ? updateLead(existing.id, leadInput) : createLead(leadInput);
    leadId = Number((saved as any)?.id);
    let lead = getLead(leadId) as any;
    companyId = lead?.primaryCompanyId || null;
    stages.push(stage("save_lead", existing?.id ? "reused" : "generated", existing?.id ? "Updated an exact existing lead." : "Created a new lead profile.", [], existing?.id ? [] : [leadId], existing?.id ? [leadId] : []));
    stages.push(stage("link_lead_company", companyId ? (initialMatch.decision === "auto_link" ? "reused" : "generated") : initialMatch.decision === "pending_confirmation" ? "pending_confirmation" : "skipped",
      companyId ? "Lead linked to its primary company." : initialMatch.decision === "pending_confirmation" ? "Company match requires confirmation." : "Lead remains unassigned."));

    let b3: any = { b3Snapshot: "", b3Card: "", confidence: "" };
    let companyInofit: any = null;
    if (companyId) {
      const existingB3 = b3ProfilesRepo.getByCompany(companyId) as any;
      if (existingB3 && (existingB3.snapshot || existingB3.card)) {
        b3 = { b3Snapshot: existingB3.snapshot, b3Card: existingB3.card, confidence: existingB3.confidence, evidenceLimitations: existingB3.evidence_limitations };
        stages.push(stage("company_b3", "reused", "Existing active company B3 reused.", [], [], [existingB3.id]));
      } else {
        b3 = await generateB3Automation({ company: companiesRepo.get(companyId), research, pdfText });
        const profile = b3ProfilesRepo.upsert(companyId, { snapshot: b3.b3Snapshot, card: b3.b3Card, confidence: b3.confidence, evidenceLimitations: b3.evidenceLimitations, sourceLeadId: leadId }) as any;
        stages.push(stage("company_b3", "generated", "Generated the first company-level B3.", [], [profile?.id].filter(Boolean)));
      }

      companyInofit = inofitOffersRepo.getCompany(companyId);
      if (companyInofit?.offer) {
        stages.push(stage("company_inofit", "reused", "Existing active Company InoFit reused.", [], [], [companyInofit.id]));
      } else {
        const generated = await generateOpportunityAutomation({ scope: "company", company: companiesRepo.get(companyId), b3 });
        inofitOffersRepo.upsertCompany(companyId, generated.inofitOffer || "", generated.confidence || "");
        companyInofit = inofitOffersRepo.getCompany(companyId);
        stages.push(stage("company_inofit", "generated", "Generated Company InoFit from company B3.", [], [companyInofit?.id].filter(Boolean)));
      }
    } else {
      const warning = "Company not safely identified. B3 and Company InoFit were not generated.";
      warnings.push(warning);
      stages.push(stage("company_b3", "skipped", warning, [warning]));
      stages.push(stage("company_inofit", "skipped", warning, [warning]));
    }

    const fit = await generateOpportunityAutomation({ scope: "lead_entry", research, b3, companyInofit });
    const leadEntryWrite = inofitOffersRepo.upsertLeadEntry(leadId, companyId, fit.inofitOffer || "", fit.confidence || "");
    stages.push(stage("lead_entry_inofit", leadEntryWrite.governedCurrentPreserved ? "pending_confirmation" : "generated",
      leadEntryWrite.governedCurrentPreserved
        ? "Governed Lead Entry InoFit was preserved. Explicit reviewed adoption is required."
        : companyId ? "Generated lead entry strategy using P3 and company context." : "Generated limited lead entry strategy without company B3."));

    const selected = (fit.opportunities || []).find((item: any) => item.id === fit.recommendedId) || fit.opportunities?.[0];
    if (companyId && selected && Number(selected.score || 0) >= 70) {
      const title = selected.title || "Account opportunity";
      let opportunity = opportunitiesRepo.findOpenByCompanyAndTitle(companyId, title);
      const reusedOpportunity = Boolean(opportunity);
      if (!opportunity) opportunity = opportunitiesRepo.create({ companyId, title, description: selected.whyFit || "", confidence: fit.confidence || "" });
      opportunityId = Number(opportunity.id);
      opportunitiesRepo.linkLead(opportunityId, leadId, "entry_contact", true);
      const inofitWrite=inofitOffersRepo.upsertOpportunity(opportunityId, selected.firstScope || fit.inofitOffer || "", fit.confidence || "");
      const governedReason="Governed Opportunity InoFit was preserved. Explicit reviewed adoption is required to create a new Version.";
      stages.push(stage("opportunity_inofit",inofitWrite.governedCurrentPreserved?"pending_confirmation":reusedOpportunity?"reused":"generated",
        inofitWrite.governedCurrentPreserved?governedReason:reusedOpportunity?"Reused a qualified open opportunity and refreshed its scoped InoFit.":"Created a qualified opportunity and saved its scoped InoFit.",
        [],reusedOpportunity?[]:[opportunityId],reusedOpportunity?[opportunityId]:[]));
    } else {
      stages.push(stage("opportunity_inofit", "skipped", "Opportunity evidence or score was not sufficient."));
    }

    const outreach = await generateSelectedOutreachAutomation({ research, b3, fit, selectedOpportunity: selected || {} });
    const outreachNeedsReview = Boolean((outreach as any).relationshipReviewRequired);
    if (outreachNeedsReview) warnings.push((outreach as any).relationshipReviewMessage || "Relationship type needs review before outreach generation.");
    stages.push(stage("outreach", outreachNeedsReview ? "pending_confirmation" : "generated", outreachNeedsReview
      ? ((outreach as any).relationshipReviewMessage || "Relationship type needs review before outreach generation.")
      : "Generated lead outreach using company context where available."));
    lead = updateLead(leadId, {
      ...lead,
      msg: outreachNeedsReview ? lead.msg || "" : outreach.linkedin || outreach.email || outreach.whatsapp || lead.msg || "",
      platform: outreachNeedsReview ? lead.platform || "LinkedIn" : outreach.primaryChannel || lead.platform || "LinkedIn",
      inofitOffer: fit.inofitOffer || "",
      b3Snapshot: b3.b3Snapshot || "",
      b3Card: b3.b3Card || "",
      salutationChoice: outreach.salutationChoice || "",
      salutationReason: outreach.salutationReason || "",
      outreachInternalNote: outreach.outreachInternalNote || ""
    }) as any;

    saveEvidence({ pdfText, research, initialMatch, b3, fit, outreach, leadId, companyId, opportunityId,
      leadEntryGovernedPreserved: leadEntryWrite.governedCurrentPreserved });
    stages.push(stage("source_evidence", "generated", "Stored source and generated evidence separately from user-facing messaging."));
    try {
      const leadBriefs = refreshLeadBriefSet(leadId);
      const companyBriefs = companyId ? refreshCompanyBriefSet(companyId) : [];
      stages.push(stage("decision_briefs", "generated", "Created or refreshed operational decision briefs.", [],
        [...leadBriefs, ...companyBriefs].map((brief: any) => Number(brief?.id)).filter(Boolean)));
    } catch (error) {
      const warning = `Decision briefs could not be refreshed: ${error instanceof Error ? error.message : String(error)}`;
      warnings.push(warning);
      stages.push(stage("decision_briefs", "failed", warning, [warning]));
    }
    const nextBestAction = identity.priorityAction || selected?.cta || "Review the generated outreach and company match.";
    stages.push(stage("automation_run", "generated", "Saved automation run summary.", [], [runId]));
    automationRunsRepo.complete(runId, { leadId, companyId, opportunityId, stages, warnings });

    return summarize(runId, lead, companyId, initialMatch, stages, warnings, nextBestAction);
  } catch (error) {
    stages.push(stage("automation", "failed", error instanceof Error ? error.message : String(error)));
    automationRunsRepo.fail(runId, { leadId, companyId, stages, warnings, error });
    throw error;
  }
}

function findExactLead(identity: any) {
  const rows = db.prepare("SELECT id FROM leads WHERE (linkedin_url!='' AND lower(linkedin_url)=lower(?)) OR (email!='' AND lower(email)=lower(?)) OR (phone!='' AND replace(replace(phone,' ',''),'-','')=?) LIMIT 1")
    .get(identity.linkedinUrl || "__none__", identity.email || "__none__", String(identity.phone || "__none__").replace(/[\s-]/g, "")) as { id: number } | undefined;
  return rows ? getLead(rows.id) as any : null;
}

function saveEvidence(input: any) {
  const common = { leadId: input.leadId, companyId: input.companyId, opportunityId: input.opportunityId };
  sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "pdf_extracted_text", title: "Imported lead PDF", excerpt: input.pdfText, confidence: "high" });
  sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "lead_identity", title: "Extracted lead identity", excerpt: JSON.stringify(input.research.lead || {}), confidence: input.research.confidence || "" });
  sourceEvidenceRepo.create({ scopeType: input.companyId ? "company" : "lead", ...common, sourceType: "company_identity", title: "Extracted company identity", excerpt: JSON.stringify({
    company: input.research.lead?.company || "",
    location: input.research.lead?.location || "",
    emailDomain: String(input.research.lead?.email || "").split("@")[1] || ""
  }), confidence: input.initialMatch.confidence || "" });
  sourceEvidenceRepo.create({ scopeType: input.companyId ? "company" : "lead", ...common, sourceType: "company_match", title: "Company matching evidence", excerpt: input.initialMatch.explanation, confidence: input.initialMatch.confidence, metadata: input.initialMatch });
  sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "p3_evidence", title: "P3 evidence summary", excerpt: JSON.stringify(input.research.externalEvidenceSummary || []), confidence: input.research.confidence || "" });
  if (input.companyId) sourceEvidenceRepo.create({ scopeType: "company", ...common, sourceType: "b3_evidence", title: "Company B3 evidence", excerpt: input.b3.b3Snapshot || "", confidence: input.b3.confidence || "" });
  if (!input.leadEntryGovernedPreserved) {
    sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "inofit_evidence", title: "Lead Entry InoFit evidence", excerpt: input.fit.inofitOffer || "", confidence: input.fit.confidence || "" });
  }
  sourceEvidenceRepo.create({ scopeType: "lead", ...common, sourceType: "outreach_evidence", title: "Outreach generation context", excerpt: input.outreach.outreachInternalNote || "", confidence: input.research.confidence || "" });
}

function summarize(runId: number, lead: any, companyId: number | null, match: CompanyMatchResult, stages: AutomationStage[], warnings: string[], nextBestAction: string) {
  return {
    ok: true,
    automation_run_id: runId,
    lead_id: lead.id,
    company_id: companyId,
    company_match: { status: match.status, confidence: match.confidence, score: match.score, company_name: match.company?.name || lead.company || "", explanation: match.explanation },
    stages,
    generated: stages.filter((item) => item.status === "generated").map((item) => item.stage),
    reused: stages.filter((item) => item.status === "reused").map((item) => item.stage),
    skipped: stages.filter((item) => item.status === "skipped").map((item) => ({ item: item.stage, reason: item.reason })),
    pending_confirmation: stages.filter((item) => item.status === "pending_confirmation").map((item) => ({ item: item.stage, reason: item.reason })),
    failed: stages.filter((item) => item.status === "failed").map((item) => ({ item: item.stage, reason: item.reason })),
    warnings,
    next_best_action: nextBestAction,
    lead
  };
}

function matchStage(match: CompanyMatchResult): AutomationStage {
  const status: AutomationStageStatus = match.decision === "pending_confirmation" ? "pending_confirmation"
    : match.decision === "unassigned" ? "skipped"
      : match.decision === "auto_link" ? "reused" : "generated";
  return stage("match_company", status, match.explanation, match.decision === "unassigned" ? ["Company not safely identified."] : [],
    match.decision === "create_new" ? [] : [], match.company?.id && match.decision === "auto_link" ? [match.company.id] : []);
}

function stage(name: string, status: AutomationStageStatus, reason: string, warnings: string[] = [], created: number[] = [], reused: number[] = []): AutomationStage {
  return { stage: name, status, reason, warnings, created_entity_ids: created, reused_entity_ids: reused };
}
