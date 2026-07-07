import { Router } from "express";
import { db } from "../db";
import { companyMatchCandidatesRepo } from "../db/repositories/companyMatchCandidates.repo";
import { companiesRepo } from "../db/repositories/companies.repo";
import { normalizeCompanyName } from "../db/accountBasedMigration";
import { companyMatchSchema, rejectCompanyMatchSchema } from "../schemas/companyMatch.schema";
import { parseBody } from "../schemas";
import { companyMatchingService } from "../services/companyMatching.service";
import { refreshCompanyBriefSet, refreshLeadBriefSet } from "../services/briefs/briefRefresh.service";

export const companyMatchRouter = Router();

companyMatchRouter.post("/companies/match", (req, res) => {
  const input = parseBody(companyMatchSchema, req.body);
  const match = input.leadId
    ? companyMatchingService.applyToLead(input.leadId, { ...input, source: "match_api" })
    : companyMatchingService.match(input);
  res.json({ ok: true, match });
});

companyMatchRouter.get("/company-match-candidates", (_req, res) => {
  res.json(companyMatchCandidatesRepo.listPending());
});

companyMatchRouter.post("/company-match-candidates/:id/accept", (req, res) => {
  const candidate = requirePendingCandidate(Number(req.params.id));
  if (!candidate.candidate_company_id) throw new Error("Candidate company is missing.");
  const lead = db.prepare("SELECT job_title FROM leads WHERE id=?").get(candidate.lead_id) as any;
  companiesRepo.linkLead(candidate.lead_id, candidate.candidate_company_id, lead?.job_title || "", "match_candidate_accept");
  db.prepare("UPDATE leads SET company_match_status='matched' WHERE id=?").run(candidate.lead_id);
  refreshMatchBriefsSafely(candidate.lead_id, candidate.candidate_company_id);
  res.json({ ok: true, candidate: companyMatchCandidatesRepo.setStatus(candidate.id, "accepted"), company: companiesRepo.get(candidate.candidate_company_id) });
});

companyMatchRouter.post("/company-match-candidates/:id/reject", (req, res) => {
  const candidate = requirePendingCandidate(Number(req.params.id));
  const input = parseBody(rejectCompanyMatchSchema, req.body);
  let company = null;
  if (input.createNewCompany && candidate.proposed_company_name) {
    company = companiesRepo.create(candidate.proposed_company_name, normalizeCompanyName(candidate.proposed_company_name));
    const lead = db.prepare("SELECT job_title FROM leads WHERE id=?").get(candidate.lead_id) as any;
    companiesRepo.linkLead(candidate.lead_id, company.id, lead?.job_title || "", "match_candidate_reject_create_new");
    db.prepare("UPDATE leads SET company_match_status='created_new_company' WHERE id=?").run(candidate.lead_id);
  } else {
    db.prepare("UPDATE leads SET company_match_status='rejected' WHERE id=?").run(candidate.lead_id);
  }
  refreshMatchBriefsSafely(candidate.lead_id, company?.id || candidate.candidate_company_id || null);
  res.json({ ok: true, candidate: companyMatchCandidatesRepo.setStatus(candidate.id, "rejected"), company });
});

companyMatchRouter.post("/company-match-candidates/:id/ignore", (req, res) => {
  const candidate = requirePendingCandidate(Number(req.params.id));
  db.prepare("UPDATE leads SET company_match_status='unassigned' WHERE id=? AND primary_company_id IS NULL").run(candidate.lead_id);
  refreshMatchBriefsSafely(candidate.lead_id, candidate.candidate_company_id || null);
  res.json({ ok: true, candidate: companyMatchCandidatesRepo.setStatus(candidate.id, "ignored") });
});

function requirePendingCandidate(id: number) {
  const candidate = companyMatchCandidatesRepo.get(id);
  if (!candidate) throw new Error("Company match candidate not found.");
  if (candidate.status !== "pending") throw new Error(`Company match candidate is already ${candidate.status}.`);
  return candidate;
}

function refreshMatchBriefsSafely(leadId: number, companyId: number | null) {
  try {
    refreshLeadBriefSet(leadId);
    if (companyId) refreshCompanyBriefSet(companyId);
  } catch (error) {
    console.warn(`Decision brief refresh failed after company match for lead ${leadId}:`, error);
  }
}
