import { decisionBriefsRepo } from "../../db/repositories/decisionBriefs.repo";
import { getLead } from "../leads.service";
import { compact, hasMeetingCta, sourceHash } from "./briefUtils";

export function generateMessageImprovementBrief(leadId: number, options: { force?: boolean } = {}) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const message = String(lead.msg || "").trim();
  if (!message) {
    decisionBriefsRepo.expireFor("message_improvement", "lead", leadId);
    return null;
  }
  const weaknesses: string[] = [];
  if (/came across your profile|hope this (message|email) finds you well|we are a leading|innovative solutions|synergy|touch base/i.test(message)) weaknesses.push("The opening sounds generic.");
  if (lead.company && !message.toLowerCase().includes(String(lead.company).toLowerCase().split(/\s+/)[0])) weaknesses.push("Company context is missing.");
  const roleToken = String(lead.jobTitle || "").split(/\s+/).find((token) => token.length > 4);
  if (roleToken && !message.toLowerCase().includes(roleToken.toLowerCase())) weaknesses.push("Role relevance is unclear.");
  if (message.length > 1000) weaknesses.push("The message is too long for first outreach.");
  if (!hasMeetingCta(message)) weaknesses.push("The CTA is weak or missing.");
  if (!weaknesses.length) {
    decisionBriefsRepo.expireFor("message_improvement", "lead", leadId);
    return null;
  }
  const payload = {
    lead_name: lead.name,
    company_name: lead.accountName || lead.company || "",
    current_message_weakness: weaknesses.join(" "),
    missing_context: weaknesses.filter((item) => /context|role/i.test(item)).join(" ") || "No major context gap detected.",
    recommended_angle: compact(lead.priorityAction || lead.inofitOffer || "Connect one role-specific problem to one practical outcome.", 180),
    suggested_improvement: "Use one specific company/role signal, one relevant capability, and one low-friction conversation CTA.",
    final_message_hint: "Keep the revised message concise; this brief does not replace the full drafting endpoint.",
    why_this_matters: "A generic or unclear message can waste a strong account entry opportunity.",
    next_action: "Open the message editor and address the listed weaknesses.",
    risk: weaknesses.join(" "),
    confidence: "High; based on deterministic message checks."
  };
  return decisionBriefsRepo.upsert({
    brief_type: "message_improvement", entity_type: "lead", entity_id: leadId,
    title: `Message Improvement: ${lead.name}`, summary: weaknesses.join(" "), payload,
    priority: lead.priorityLevel === "P0" || lead.priorityLevel === "P1" ? "high" : "medium",
    severity: weaknesses.length >= 3 ? "warning" : "info", expires_at: null,
    source_hash: sourceHash({ message, company: lead.company, role: lead.jobTitle, action: lead.priorityAction }),
    model: "deterministic", prompt_version: "message-improvement-v1"
  }, options);
}
