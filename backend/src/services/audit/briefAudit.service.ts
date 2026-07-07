import { db } from "../../db";
import type { AuditFinding } from "../../types/audit";

export function auditBriefsForEntity(entityType: "lead" | "company" | "opportunity", entityId: number, entityName: string): AuditFinding[] {
  const required = entityType === "lead" ? "lead_decision" : entityType === "company" ? "company_entry" : "next_best_action";
  const brief = db.prepare(`SELECT * FROM decision_briefs WHERE entity_type=? AND entity_id=? AND brief_type=?
    ORDER BY id DESC LIMIT 1`).get(entityType, entityId, required) as any;
  if (!brief) return [base("Needs Refresh", "high", `The required ${required} brief is missing.`, "Refresh deterministic decision briefs.", true)];
  if (!clean(brief.entity_type) || brief.entity_id == null || !clean(brief.title) || !clean(brief.summary)) {
    return [base("Needs Refresh", "high", "The decision brief is missing entity context, title, or summary.", "Refresh the deterministic brief.", true)];
  }
  const payload = parse(brief.payload_json);
  const action = payload.recommended_action || payload.next_action || payload.next_best_action || payload.next_move;
  if (!action && !/action|next|send|schedule|review|contact/i.test(`${brief.title} ${brief.summary}`)) {
    return [base("Needs Refresh", "medium", "The decision brief has no clear recommended next action.", "Refresh and review the brief recommendation.", true)];
  }
  const entityUpdated = db.prepare(`SELECT updated_at FROM ${entityType === "lead" ? "leads" : entityType === "company" ? "companies" : "opportunities"} WHERE id=?`).get(entityId) as any;
  if (!clean(brief.source_hash) || (entityUpdated?.updated_at && new Date(entityUpdated.updated_at) > new Date(brief.generated_at || brief.created_at))) {
    return [base("Stale Brief", "medium", "The source hash is missing or the entity changed after this brief was generated.", "Refresh the deterministic brief from current source data.", true)];
  }
  return [];

  function base(issueType: "Needs Refresh" | "Stale Brief", severity: "high" | "medium", reason: string, recommendedAction: string, safe: boolean): AuditFinding {
    return { entityType, entityId, entityName, issueType, severity, reason, recommendedAction, safeAutoFixAvailable: safe, source: "deterministic_brief_audit" };
  }
}

export function auditMeetingBriefs(): AuditFinding[] {
  const rows = db.prepare(`SELECT m.id, m.title FROM meetings m LEFT JOIN decision_briefs b
    ON b.entity_type='meeting' AND b.entity_id=m.id AND b.brief_type='meeting_prep' AND b.status='active'
    WHERE m.starts_at>=CURRENT_TIMESTAMP AND b.id IS NULL`).all() as any[];
  return rows.map((row) => ({ entityType: "meeting", entityId: row.id, entityName: row.title || `Meeting ${row.id}`,
    issueType: "Needs Refresh", severity: "medium", reason: "Upcoming meeting has no active preparation brief.",
    recommendedAction: "Generate the deterministic meeting preparation brief.", safeAutoFixAvailable: true, source: "deterministic_brief_audit" }));
}
function clean(value: unknown) { return String(value || "").trim(); }
function parse(value: string) { try { return JSON.parse(value || "{}"); } catch { return {}; } }
