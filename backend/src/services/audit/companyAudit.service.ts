import { db } from "../../db";
import type { AuditFinding } from "../../types/audit";
import { auditBriefsForEntity } from "./briefAudit.service";

export function auditCompany(company: any): AuditFinding[] {
  const name = clean(company.name) || `Company ${company.id}`;
  const items: AuditFinding[] = [];
  const add = (issueType: AuditFinding["issueType"], severity: AuditFinding["severity"], reason: string, action: string, options: Partial<AuditFinding> = {}) =>
    items.push({ entityType: "company", entityId: company.id, entityName: name, issueType, severity, reason, recommendedAction: action, source: "deterministic_company_audit", ...options });
  if (!clean(company.normalized_name)) add("Missing Data", "high", "Company normalized name is missing.", "Review and normalize the company identity.", { requiresUserConfirmation: true });
  const leads = db.prepare("SELECT id FROM lead_company_roles WHERE company_id=?").all(company.id) as any[];
  if (!leads.length) add("Needs Human Review", "medium", "Company has no known lead or explicit company-only classification.", "Confirm company-only status and create a contact discovery plan.", { requiresUserConfirmation: true, metadata: { subtype: "needs_contact_discovery" } });
  const b3 = db.prepare("SELECT id, snapshot, card FROM b3_profiles WHERE company_id=? AND status='active'").get(company.id) as any;
  if (!b3 || (!clean(b3.snapshot) && !clean(b3.card))) add("Needs B3", "high", "Company has no active company-level B3.", "Select this company for B3 generation.", { requiresAi: true, requiresUserConfirmation: true });
  const inofit = db.prepare("SELECT id FROM inofit_offers WHERE scope_type='company' AND company_id=? AND status='active' AND trim(offer)!='' LIMIT 1").get(company.id) as any;
  if (!inofit) add("Needs Company InoFit", "medium", "Company has no active company-scope InoFit.", "Select this company for Company InoFit generation.", { requiresAi: true, requiresUserConfirmation: true });
  const pending = db.prepare("SELECT COUNT(*) AS count FROM company_match_candidates WHERE candidate_company_id=? AND status='pending'").get(company.id) as any;
  if (pending.count) add("Needs Company Match", "medium", `${pending.count} company match candidate(s) await confirmation.`, "Review pending matches.", { requiresUserConfirmation: true });
  const legacy = db.prepare(`SELECT COUNT(DISTINCT trim(COALESCE(b.snapshot,'') || char(0) || COALESCE(b.card,''))) AS count
    FROM b3_analysis b JOIN leads l ON l.id=b.lead_id WHERE l.primary_company_id=? AND (trim(b.snapshot)!='' OR trim(b.card)!='')`).get(company.id) as any;
  if (legacy.count > 1) add("Conflicting Legacy B3", "high", "Multiple different legacy lead-level B3 records map to this company.", "Compare sources and choose the company-level B3 manually.", { requiresUserConfirmation: true });
  items.push(...auditBriefsForEntity("company", company.id, name));
  return items;
}
function clean(value: unknown) { return String(value || "").trim(); }
