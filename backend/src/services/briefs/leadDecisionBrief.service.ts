import { decisionBriefsRepo } from "../../db/repositories/decisionBriefs.repo";
import { getLead } from "../leads.service";
import { compact, firstUseful, priorityFromLevel, sourceHash } from "./briefUtils";

export function generateLeadDecisionBrief(leadId: number, options: { force?: boolean } = {}) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const company = lead.accountName || lead.company || "Unassigned company";
  const replied = Boolean(String(lead.answer || "").trim());
  const sent = Boolean(lead.dateMsgSent);
  const why = compact([
    lead.jobTitle && `${lead.jobTitle} at ${company}`,
    lead.priorityLevel && `${lead.priorityLevel} priority`,
    replied ? "has replied" : sent ? "is awaiting reply" : "has not been contacted"
  ].filter(Boolean).join("; "), 180);
  const bestAngle = firstUseful(lead.inofitOffer, lead.priorityAction || `Connect the lead's role to one practical ${company} priority.`);
  const nextAction = replied
    ? "Confirm the response context and propose the smallest useful next step."
    : sent ? (lead.dateToFollowup ? `Review or follow up by ${lead.dateToFollowup}.` : "Wait for the agreed response window before following up.")
      : "Review the prepared message and send through the strongest available channel.";
  const risk = lead.companyMatchStatus === "pending_confirmation"
    ? "Company match is unresolved; confirm the account before company-level outreach."
    : lead.primaryCompanyId ? "Check account relationship history before contacting another person at the same company." : "Company context is limited.";
  const confidence = compact(lead.confidence || "Medium; validate assumptions in conversation.", 100);
  const payload = {
    lead_name: lead.name,
    company_name: company,
    why_this_lead_matters: why,
    why_this_matters: why,
    best_angle: bestAngle,
    say_this: compact(lead.priorityAction || `Reference ${lead.jobTitle || "the lead's role"} and one relevant business outcome.`, 180),
    avoid_this: "Avoid a generic product pitch, unverified claims, and contacting multiple colleagues without checking relationship history.",
    next_action: nextAction,
    asset_needed: replied ? "A concise meeting agenda or relevant one-page proof point." : sent ? "A channel-appropriate follow-up." : "A short personalized outreach message.",
    risk,
    confidence
  };
  const hash = sourceHash({
    lead: [lead.name, lead.jobTitle, lead.priorityLevel, lead.priorityScore, lead.status, lead.answer, lead.dateMsgSent, lead.dateToFollowup, lead.priorityAction, lead.msg, lead.companyMatchStatus],
    p3: [lead.p3Snapshot, lead.p3Card], company: [lead.primaryCompanyId, company, lead.b3Snapshot, lead.inofitOffer]
  });
  return decisionBriefsRepo.upsert({
    brief_type: "lead_decision", entity_type: "lead", entity_id: leadId,
    title: `Lead Decision Brief: ${lead.name}`, summary: `${why}. Next: ${nextAction}`,
    payload, priority: priorityFromLevel(lead.priorityLevel, lead.priorityScore),
    severity: risk.includes("unresolved") ? "warning" : "info", expires_at: null,
    source_hash: hash, model: "deterministic", prompt_version: "lead-decision-v1"
  }, options);
}
