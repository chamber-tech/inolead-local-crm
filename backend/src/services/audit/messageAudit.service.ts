import { db } from "../../db";
import type { AuditFinding } from "../../types/audit";

export function auditLeadMessage(lead: any): AuditFinding[] {
  const required = Boolean(clean(lead.message_type) || clean(lead.platform) || clean(lead.date_msg_sent));
  const message = clean(lead.msg);
  if (!message) return required ? [finding(lead, "Missing Message", "high", "This lead has an outreach type or channel but no message.", "Create a message using the lead P3 and company context.", true)] : [];

  const issues: string[] = [];
  const lower = message.toLowerCase();
  if (/^(hi|hello|dear)\b.{0,45}(hope (you are|you're) well|reaching out|connect)/i.test(message)) issues.push("generic opening");
  if (lead.company && !lower.includes(clean(lead.company).toLowerCase().split(/[|,&]/)[0].trim())) issues.push("missing company context");
  const roleToken = clean(lead.job_title).toLowerCase().split(/\s+/).find((token) => token.length > 5);
  if (roleToken && !lower.includes(roleToken)) issues.push("missing role relevance");
  if (!/(call|conversation|meeting|discuss|explore|connect|available|interested|open to)/i.test(message)) issues.push("weak or missing CTA");
  if (message.length > 1400 || message.split(/\s+/).length > 220) issues.push("too long");
  if (/(act now|urgent response|required immediately|you must)/i.test(message)) issues.push("overly aggressive wording");
  if (/(guaranteed|best in the world|proven to always|100% success)/i.test(message)) issues.push("unsupported claim");
  if (!/(regards|sincerely|best,|hamid|inofamily)/i.test(message)) issues.push("missing sender footer");
  if (issues.length) return [finding(lead, "Weak Message", issues.length >= 4 ? "high" : "medium",
    `Deterministic message review found: ${issues.join(", ")}.`, "Review or explicitly regenerate this message; do not send it unchanged.", true, { checks: issues })];
  return [];
}

function clean(value: unknown) { return String(value || "").trim(); }
function finding(lead: any, issueType: "Missing Message" | "Weak Message", severity: "high" | "medium", reason: string, recommendedAction: string, requiresAi: boolean, metadata: Record<string, unknown> = {}): AuditFinding {
  return { entityType: "message", entityId: lead.id, entityName: lead.name || `Lead ${lead.id}`, issueType, severity, reason,
    recommendedAction, requiresAi, requiresUserConfirmation: true, source: "deterministic_message_rules", metadata };
}

export function refreshMessageClassification(leadId: number) {
  const lead = db.prepare("SELECT * FROM leads WHERE id=?").get(leadId) as any;
  return lead ? auditLeadMessage(lead) : [];
}
