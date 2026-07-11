import { db } from "../../db";
import { intelligenceAuditRepo } from "../../db/repositories/intelligenceAudit.repo";
import type { AuditFinding } from "../../types/audit";
import { auditBriefsForEntity, auditMeetingBriefs } from "./briefAudit.service";
import { auditCompany } from "./companyAudit.service";
import { auditLead } from "./leadAudit.service";

export type AuditRunInput = { scope: "all" | "selected"; entityType?: "lead" | "company" | "opportunity"; entityIds?: number[] };

export function runIntelligenceAudit(input: AuditRunInput) {
  const runId = intelligenceAuditRepo.createRun(input.scope);
  const errors: string[] = [], warnings: string[] = [];
  let findings: AuditFinding[] = [];
  const auditedEntities: Array<{ entityType: string; entityId: number | null }> = [];
  try {
    if (input.scope === "all" || input.entityType === "lead") {
      const leads = select("leads", input.entityType === "lead" ? input.entityIds : undefined);
      for (const lead of leads) { auditedEntities.push({ entityType: "lead", entityId: lead.id }); collect(() => withOk(auditLead(lead), "lead", lead.id, lead.name || `Lead ${lead.id}`)); }
    }
    if (input.scope === "all" || input.entityType === "company") {
      const companies = select("companies", input.entityType === "company" ? input.entityIds : undefined);
      for (const company of companies) { auditedEntities.push({ entityType: "company", entityId: company.id }); collect(() => withOk(auditCompany(company), "company", company.id, company.name || `Company ${company.id}`)); }
    }
    if (input.scope === "all" || input.entityType === "opportunity") {
      const opportunities = select("opportunities", input.entityType === "opportunity" ? input.entityIds : undefined);
      for (const opportunity of opportunities) {
        auditedEntities.push({ entityType: "opportunity", entityId: opportunity.id });
        const local = auditBriefsForEntity("opportunity", opportunity.id, opportunity.title || `Opportunity ${opportunity.id}`);
        const fit = db.prepare("SELECT id FROM inofit_offers WHERE scope_type='opportunity' AND opportunity_id=? AND status='active' AND trim(offer)!=''").get(opportunity.id);
        if (!fit) local.push({ entityType: "opportunity", entityId: opportunity.id, entityName: opportunity.title,
          issueType: "Needs Opportunity InoFit", severity: "medium", reason: "Opportunity has no active opportunity-scope InoFit.",
          recommendedAction: "Select this opportunity for InoFit generation.", requiresAi: true, requiresUserConfirmation: true, source: "deterministic_opportunity_audit" });
        findings.push(...withOk(local, "opportunity", opportunity.id, opportunity.title));
      }
    }
    if (input.scope === "all") {
      const meetingFindings = auditMeetingBriefs();
      auditedEntities.push(...meetingFindings.map((item) => ({ entityType: item.entityType, entityId: item.entityId })));
      findings.push(...meetingFindings);
    }
  } catch (error) { errors.push(error instanceof Error ? error.message : String(error)); }
  findings.forEach((item) => intelligenceAuditRepo.addItem(runId, item));
  const staleResolved = intelligenceAuditRepo.resolveStaleOpenFindings(auditedEntities, findings.map(findingKey), runId);
  if (staleResolved) warnings.push(`${staleResolved} previously open finding(s) were auto-resolved because the latest audit did not reproduce them.`);
  const counts = Object.fromEntries(findings.reduce((map, item) => map.set(item.issueType, (map.get(item.issueType) || 0) + 1), new Map<string, number>()));
  const summary = {
    total_leads: count("leads"), total_companies: count("companies"), total_opportunities: count("opportunities"), total_items: findings.length,
    ok: counts.OK || 0, needs_refresh: (counts["Needs Refresh"] || 0) + (counts["Stale Brief"] || 0),
    missing_company: counts["Needs Company Match"] || 0, needs_b3: counts["Needs B3"] || 0,
    needs_company_inofit: counts["Needs Company InoFit"] || 0, weak_messages: counts["Weak Message"] || 0,
    missing_messages: counts["Missing Message"] || 0, stale_briefs: counts["Stale Brief"] || 0,
    needs_human_review: counts["Needs Human Review"] || 0, by_issue: counts
  };
  return intelligenceAuditRepo.finishRun(runId, summary, warnings, errors);

  function collect(fn: () => AuditFinding[]) {
    try { findings.push(...fn()); }
    catch (error) { warnings.push(error instanceof Error ? error.message : String(error)); }
  }
}

function select(table: "leads" | "companies" | "opportunities", ids?: number[]) {
  if (!ids?.length) return db.prepare(`SELECT * FROM ${table}`).all() as any[];
  return db.prepare(`SELECT * FROM ${table} WHERE id IN (${ids.map(() => "?").join(",")})`).all(...ids) as any[];
}
function count(table: string) { return Number((db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as any).count); }
function withOk(items: AuditFinding[], entityType: string, entityId: number | null, entityName: string) {
  return items.length ? items : [{ entityType, entityId, entityName, issueType: "OK", severity: "info", reason: "No deterministic audit issue was found.", recommendedAction: "No action required.", source: "deterministic_audit" } as AuditFinding];
}
function findingKey(item: AuditFinding) {
  return `${item.entityType}:${item.entityId ?? "none"}:${item.issueType}:${String(item.metadata?.subtype || "")}`;
}
