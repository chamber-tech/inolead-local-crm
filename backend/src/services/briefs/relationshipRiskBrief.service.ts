import { db } from "../../db";
import { companiesRepo } from "../../db/repositories/companies.repo";
import { decisionBriefsRepo } from "../../db/repositories/decisionBriefs.repo";
import { sourceHash } from "./briefUtils";

export function generateRelationshipRiskBrief(companyId: number, options: { force?: boolean } = {}) {
  const company = companiesRepo.get(companyId);
  if (!company) throw new Error("Company not found.");
  const leads = db.prepare(`SELECT l.id, l.name, l.job_title AS jobTitle, l.priority_level AS priorityLevel,
    l.status, l.answer, l.date_msg_sent AS dateMsgSent, l.company_match_status AS companyMatchStatus
    FROM lead_company_roles r JOIN leads l ON l.id=r.lead_id WHERE r.company_id=? AND l.status!='archived'`).all(companyId) as any[];
  const pending = db.prepare("SELECT count(*) AS count FROM company_match_candidates WHERE candidate_company_id=? AND status='pending'").get(companyId) as any;
  const contacted = leads.filter((lead) => lead.dateMsgSent || lead.answer);
  const replied = leads.filter((lead) => lead.answer);
  const uncontacted = leads.filter((lead) => !lead.dateMsgSent && !lead.answer);
  const pendingMessages = leads.filter((lead) => ["message_ready", "not_sent", "new"].includes(String(lead.status || "").toLowerCase()));
  const hasRisk = Number(pending?.count || 0) > 0 || (leads.length > 1 && contacted.length > 0);
  if (!hasRisk) {
    decisionBriefsRepo.expireFor("relationship_risk", "company", companyId);
    return null;
  }
  const riskType = pending?.count
    ? "unresolved_company_match"
    : replied.length && uncontacted.length ? "parallel_outreach_after_reply"
      : contacted.length > 1 ? "multiple_contacted_leads" : "account_path_unclear";
  const recommended = replied.length
    ? `Use ${replied[0].name}'s active relationship as the primary path before messaging another ${company.name} lead.`
    : `Review all ${company.name} outreach history and choose one coordinated entry path.`;
  const payload = {
    company_name: company.name,
    risk_type: riskType,
    known_leads: leads.map((lead) => ({ id: lead.id, name: lead.name, role: lead.jobTitle, status: lead.status })),
    contacted_leads: contacted.map((lead) => ({ id: lead.id, name: lead.name, replied: Boolean(lead.answer) })),
    pending_messages: pendingMessages.map((lead) => ({ id: lead.id, name: lead.name, status: lead.status })),
    recommended_action: recommended,
    do_not_do: "Do not send parallel, contradictory, or duplicate outreach to another person at this account.",
    severity: replied.length || contacted.length > 1 ? "critical" : "warning",
    why_this_matters: `${company.name} has ${leads.length} known leads and ${contacted.length} active contact paths.`,
    next_action: recommended,
    risk: riskType,
    confidence: "High; based on CRM relationship state."
  };
  return decisionBriefsRepo.upsert({
    brief_type: "relationship_risk", entity_type: "company", entity_id: companyId,
    title: `Relationship Risk: ${company.name}`,
    summary: `${company.name} has ${leads.length} related leads; ${contacted.length} have been contacted. ${recommended}`,
    payload, priority: replied.length || contacted.length > 1 ? "critical" : "high",
    severity: replied.length || contacted.length > 1 ? "critical" : "warning", expires_at: null,
    source_hash: sourceHash({ leads, pending: pending?.count || 0 }), model: "deterministic",
    prompt_version: "relationship-risk-v1"
  }, options);
}

export function generateAllRelationshipRiskBriefs() {
  return companiesRepo.list().map((company) => generateRelationshipRiskBrief(company.id)).filter(Boolean);
}
