import { db } from "../../db";
import { companiesRepo } from "../../db/repositories/companies.repo";
import { decisionBriefsRepo } from "../../db/repositories/decisionBriefs.repo";
import { compact, firstUseful, priorityFromLevel, sourceHash } from "./briefUtils";

export function generateCompanyEntryBrief(companyId: number, options: { force?: boolean } = {}) {
  const company = companiesRepo.get(companyId);
  if (!company) throw new Error("Company not found.");
  const leads = db.prepare(`SELECT l.id, l.name, l.job_title AS jobTitle, l.priority_level AS priorityLevel,
    l.priority_score AS priorityScore, l.status, l.answer, l.date_msg_sent AS dateMsgSent
    FROM lead_company_roles r JOIN leads l ON l.id=r.lead_id WHERE r.company_id=?`).all(companyId) as any[];
  const b3 = db.prepare("SELECT * FROM b3_profiles WHERE company_id=? AND status='active'").get(companyId) as any;
  const inofit = db.prepare("SELECT * FROM inofit_offers WHERE company_id=? AND scope_type='company' AND status='active' ORDER BY id DESC LIMIT 1").get(companyId) as any;
  const opportunities = db.prepare("SELECT * FROM opportunities WHERE company_id=? AND status='open' ORDER BY id DESC").all(companyId) as any[];
  const ranked = leads.slice().sort((a, b) => entryScore(b) - entryScore(a));
  const best = ranked[0];
  const mainOpportunity = compact(opportunities[0]?.title || firstUseful(inofit?.offer, firstUseful(b3?.snapshot, "Validate one operational priority before proposing a solution.")), 180);
  const strategy = best
    ? `${best.name} is the strongest current entry point based on priority and relationship state. Coordinate account outreach through this relationship first.`
    : "No known lead is linked. Start a contact-discovery plan for an operational owner, economic buyer, and executive sponsor.";
  const payload = {
    company_name: company.name,
    main_opportunity: mainOpportunity,
    known_leads: ranked.map((lead) => ({ id: lead.id, name: lead.name, role: lead.jobTitle, priority: lead.priorityLevel, status: lead.status })),
    best_entry_person: best ? { id: best.id, name: best.name, role: best.jobTitle } : null,
    recommended_entry_strategy: strategy,
    what_to_offer: firstUseful(inofit?.offer, "A focused discovery conversation tied to a validated operational need."),
    what_not_to_offer: "Do not begin with a broad CRM/ERP/AI catalogue or contact several employees independently.",
    next_company_action: best ? `Review ${best.name}'s lead brief and relationship history.` : "Run contact discovery before personal outreach.",
    confidence: b3?.confidence || (leads.length ? "Medium" : "Low")
  };
  const hash = sourceHash({ company, leads, b3, inofit, opportunities });
  return decisionBriefsRepo.upsert({
    brief_type: "company_entry", entity_type: "company", entity_id: companyId,
    title: `Company Entry Brief: ${company.name}`, summary: `${mainOpportunity} ${strategy}`,
    payload, priority: best ? priorityFromLevel(best.priorityLevel, best.priorityScore) : "medium",
    severity: leads.length > 1 ? "info" : "none", expires_at: null, source_hash: hash,
    model: "deterministic", prompt_version: "company-entry-v1"
  }, options);
}

function entryScore(lead: any) {
  return Number(lead.priorityScore || 0) + (lead.answer ? 30 : 0) + (lead.dateMsgSent ? 10 : 0) - (lead.status === "archived" ? 100 : 0);
}
