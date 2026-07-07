import { db } from "../../db";
import type { AuditFinding } from "../../types/audit";
import { auditBriefsForEntity } from "./briefAudit.service";
import { auditLeadMessage } from "./messageAudit.service";

export function auditLead(lead: any): AuditFinding[] {
  const name = clean(lead.name) || `Lead ${lead.id}`;
  const items: AuditFinding[] = [];
  const add = (issueType: AuditFinding["issueType"], severity: AuditFinding["severity"], reason: string, action: string, options: Partial<AuditFinding> = {}) =>
    items.push({ entityType: "lead", entityId: lead.id, entityName: name, issueType, severity, reason, recommendedAction: action, source: "deterministic_lead_audit", ...options });
  if (!clean(lead.name)) add("Missing Data", "critical", "Lead name is empty.", "Add a verified lead name.", { requiresUserConfirmation: true });
  if (!Number(lead.priority_score) || !clean(lead.priority_level)) add("Missing Data", "medium", "Priority score or level is missing.", "Review and calculate priority using the current scoring guide.", { requiresUserConfirmation: true });
  const role = db.prepare("SELECT id FROM lead_company_roles WHERE lead_id=? AND company_id=? AND is_primary=1 LIMIT 1").get(lead.id, lead.primary_company_id) as any;
  if (!lead.primary_company_id || !role) add("Needs Company Match", "high", "Lead is not safely linked to a primary company and role.", "Run company matching; confirm medium-confidence matches manually.", { safeAutoFixAvailable: true, requiresUserConfirmation: !clean(lead.company) });
  const p3 = db.prepare("SELECT snapshot, card FROM p3_analysis WHERE lead_id=?").get(lead.id) as any;
  if (!p3 || (!clean(p3.snapshot) && !clean(p3.card))) add("Missing Data", "high", "Lead P3 is missing.", "Select this lead for AI P3 refresh.", { requiresAi: true, requiresUserConfirmation: true, metadata: { subtype: "missing_p3" } });
  const inofit = db.prepare(`SELECT id FROM inofit_offers WHERE scope_type='lead_entry' AND lead_id=?
    AND company_id IS ? AND status='active' AND trim(offer)!='' LIMIT 1`).get(lead.id, lead.primary_company_id || null) as any;
  if (!inofit) add("Needs Lead Entry InoFit", "medium", "No active lead-entry InoFit exists for this lead and company context.", "Select this lead for Lead Entry InoFit generation.", { requiresAi: true, requiresUserConfirmation: true });
  const evidence = db.prepare("SELECT id FROM source_evidence WHERE lead_id=? LIMIT 1").get(lead.id) as any;
  if (!evidence) add("Missing Data", "medium", "No source evidence is attached to this lead.", "Create evidence from an existing PDF source or add verified evidence.", { safeAutoFixAvailable: true, metadata: { subtype: "missing_source_evidence" } });
  if (clean(lead.date_msg_sent) && !clean(lead.answer) && !clean(lead.date_to_followup)) add("Needs Human Review", "high", "A message was sent but no follow-up date is recorded.", "Confirm the outreach date and schedule a follow-up.", { requiresUserConfirmation: true });
  const legacyB3 = db.prepare("SELECT snapshot, card FROM b3_analysis WHERE lead_id=?").get(lead.id) as any;
  if (legacyB3 && !lead.primary_company_id) add("Conflicting Legacy B3", "high", "A legacy lead-level B3 exists without a confirmed company owner.", "Confirm the company before migrating or refreshing B3.", { requiresUserConfirmation: true });
  items.push(...auditLeadMessage(lead), ...auditBriefsForEntity("lead", lead.id, name));
  return items;
}
function clean(value: unknown) { return String(value || "").trim(); }
