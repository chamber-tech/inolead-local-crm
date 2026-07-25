import { db } from "../../db";
import type { AuditFinding } from "../../types/audit";

export const intelligenceAuditRepo = {
  createRun(scope: string, runType = "intelligence") {
    const result = db.prepare(`INSERT INTO intelligence_audit_runs (run_type, scope, status, started_at)
      VALUES (?, ?, 'running', CURRENT_TIMESTAMP)`).run(runType, scope);
    return Number(result.lastInsertRowid);
  },
  addItem(runId: number, item: AuditFinding) {
    const existing = findLifecycleMatch(item);
    if (existing?.status === "ignored") {
      db.prepare(`UPDATE intelligence_audit_items SET run_id=?, severity=?, reason=?, recommended_action=?,
        safe_auto_fix_available=?, requires_ai=?, requires_user_confirmation=?, source=?, metadata_json=?,
        updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(runId, item.severity, item.reason, item.recommendedAction,
        item.safeAutoFixAvailable ? 1 : 0, item.requiresAi ? 1 : 0, item.requiresUserConfirmation ? 1 : 0,
        item.source || "deterministic_audit", JSON.stringify({ ...(existing.metadata || {}), ...(item.metadata || {}), lastDetectedAt: new Date().toISOString(), lastDetectedRunId: runId }), existing.id);
      return existing.id;
    }
    if (existing) {
      db.prepare(`UPDATE intelligence_audit_items SET run_id=?, entity_name=?, severity=?, reason=?, recommended_action=?,
        safe_auto_fix_available=?, requires_ai=?, requires_user_confirmation=?, source=?, status=?, metadata_json=?,
        updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(runId, item.entityName, item.severity, item.reason, item.recommendedAction,
        item.safeAutoFixAvailable ? 1 : 0, item.requiresAi ? 1 : 0, item.requiresUserConfirmation ? 1 : 0,
        item.source || "deterministic_audit", item.issueType === "OK" ? "resolved" : "open",
        JSON.stringify(clearTriage({ ...(existing.metadata || {}), ...(item.metadata || {}), reopenedByRunId: runId, lastDetectedAt: new Date().toISOString(), lastDetectedRunId: runId })), existing.id);
      return existing.id;
    }
    const result = db.prepare(`INSERT INTO intelligence_audit_items
      (run_id, entity_type, entity_id, entity_name, issue_type, severity, reason, recommended_action,
       safe_auto_fix_available, requires_ai, requires_user_confirmation, source, status, metadata_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(runId, item.entityType, item.entityId,
      item.entityName, item.issueType, item.severity, item.reason, item.recommendedAction,
      item.safeAutoFixAvailable ? 1 : 0, item.requiresAi ? 1 : 0, item.requiresUserConfirmation ? 1 : 0,
      item.source || "deterministic_audit", item.issueType === "OK" ? "resolved" : "open", JSON.stringify({ ...(item.metadata || {}), lastDetectedAt: new Date().toISOString(), lastDetectedRunId: runId }));
    return Number(result.lastInsertRowid);
  },
  resolveStaleOpenFindings(auditedEntities: Array<{ entityType: string; entityId: number | null }>, activeKeys: string[], runId: number) {
    if (!auditedEntities.length) return 0;
    const active = new Set(activeKeys);
    const audited = new Set(auditedEntities.map((entity) => entityKey(entity.entityType, entity.entityId)));
    const rows = this.listItems({ status: "open" }).filter((item: any) =>
      item.issue_type !== "OK" && audited.has(entityKey(item.entity_type, item.entity_id)) && !active.has(findingKey(item)));
    const update = db.prepare(`UPDATE intelligence_audit_items SET status='resolved',
      metadata_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`);
    rows.forEach((row: any) => update.run(JSON.stringify({ ...(row.metadata || {}), autoResolvedByRunId: runId, autoResolvedReason: "Finding was not reproduced by the latest selected audit." }), row.id));
    return rows.length;
  },
  finishRun(id: number, summary: unknown, warnings: string[] = [], errors: string[] = []) {
    db.prepare(`UPDATE intelligence_audit_runs SET status=?, completed_at=CURRENT_TIMESTAMP,
      summary_json=?, warnings_json=?, errors_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(errors.length ? "completed_with_errors" : "completed", JSON.stringify(summary), JSON.stringify(warnings), JSON.stringify(errors), id);
    return this.getRun(id);
  },
  listRuns() { return db.prepare("SELECT * FROM intelligence_audit_runs ORDER BY id DESC").all().map(mapRun); },
  getRun(id: number) {
    const row = db.prepare("SELECT * FROM intelligence_audit_runs WHERE id=?").get(id) as any;
    if (!row) return null;
    return { ...mapRun(row), items: this.listItems({ runId: id }) };
  },
  listItems(filters: { runId?: number; entityType?: string; issueType?: string; severity?: string; status?: string } = {}) {
    const where: string[] = [], params: unknown[] = [];
    for (const [column, value] of [["run_id", filters.runId], ["entity_type", filters.entityType], ["issue_type", filters.issueType], ["severity", filters.severity], ["status", filters.status]] as const) {
      if (value !== undefined) { where.push(`${column}=?`); params.push(value); }
    }
    return (db.prepare(`SELECT * FROM intelligence_audit_items ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 ELSE 5 END, id`).all(...params) as any[]).map(mapItem);
  },
  getItem(id: number) { const row = db.prepare("SELECT * FROM intelligence_audit_items WHERE id=?").get(id) as any; return row ? mapItem(row) : null; },
  setItemStatus(id: number, status: "open" | "resolved" | "ignored", reason = "") {
    const current = this.getItem(id) as any;
    if (!current) return null;
    const now = new Date().toISOString();
    const disposition = status === "open" ? {} : {
      triageDisposition: status,
      triageReason: reason || (status === "ignored" ? "Ignored until explicitly reopened." : "Marked resolved by user."),
      triageUpdatedAt: now,
    };
    const metadata = status === "open"
      ? clearTriage({ ...(current.metadata || {}), reopenedAt: now })
      : { ...(current.metadata || {}), ...disposition };
    db.prepare("UPDATE intelligence_audit_items SET status=?, metadata_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status, JSON.stringify(metadata), id);
    return this.getItem(id);
  },
  skipItem(id: number, reason = "") {
    const current = this.getItem(id) as any;
    if (!current) return null;
    const now = new Date().toISOString();
    const metadata = { ...(current.metadata || {}), triageDisposition: "skipped", triageReason: reason || "Skipped for this audit cycle.", triageUpdatedAt: now, skippedRunId: current.run_id };
    db.prepare("UPDATE intelligence_audit_items SET status='resolved', metadata_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(JSON.stringify(metadata), id);
    return this.getItem(id);
  }
};

function json(value: string, fallback: unknown) { try { return JSON.parse(value || ""); } catch { return fallback; } }
function mapRun(row: any) { return { ...row, summary: json(row.summary_json, {}), warnings: json(row.warnings_json, []), errors: json(row.errors_json, []) }; }
function mapItem(row: any) {
  const metadata = json(row.metadata_json, {}) as Record<string, unknown>;
  return {
    ...row,
    safe_auto_fix_available: Boolean(row.safe_auto_fix_available),
    requires_ai: Boolean(row.requires_ai),
    requires_user_confirmation: Boolean(row.requires_user_confirmation),
    metadata,
    triage_disposition: metadata.triageDisposition || (row.status === "ignored" ? "ignored" : row.status === "resolved" ? "resolved" : "open"),
    triage_reason: metadata.triageReason || "",
    last_detected_at: metadata.lastDetectedAt || row.updated_at,
    actionability: guidance(row, metadata),
  };
}
function clearTriage(metadata: Record<string, unknown>) {
  const next = { ...metadata };
  for (const key of ["triageDisposition", "triageReason", "triageUpdatedAt", "skippedRunId"]) delete next[key];
  return next;
}
function guidance(row: any, metadata: Record<string, unknown>) {
  const subtype = String(metadata.subtype || "");
  const route = routeFor(row, subtype);
  const fixability = row.safe_auto_fix_available ? "deterministic_safe_fix" : row.requires_ai ? "interactive_ai_workflow" : "human_review";
  return {
    issueTitle: issueTitle(row.issue_type, subtype),
    explanation: row.reason || "A deterministic audit rule detected an issue that needs review.",
    impact: impactFor(row.issue_type),
    recommendedAction: row.recommended_action || "Open the affected record and review it.",
    fixability,
    suggestedMode: row.safe_auto_fix_available ? "safe_auto_fix" : row.requires_ai ? "ai_refresh_selected" : "review_required",
    route,
    riskLevel: row.requires_ai ? "high" : row.safe_auto_fix_available ? "moderate" : "safe",
  };
}
function issueTitle(issueType: string, subtype: string) {
  if (subtype === "missing_p3") return "Lead P3 profile is missing";
  if (subtype === "missing_source_evidence") return "Source evidence is missing";
  const titles: Record<string, string> = {
    "Needs Company Match": "Company match needs review", "Needs B3": "Company B3 is missing",
    "Needs Company InoFit": "Company InoFit is missing", "Needs Lead Entry InoFit": "Lead InoFit is missing",
    "Weak Message": "Outreach message needs quality review", "Missing Message": "Outreach message is missing",
    "Stale Brief": "Decision brief is stale", "Needs Refresh": "Decision brief needs refresh",
    "Needs Human Review": "Human decision is required", "Conflicting Legacy B3": "Legacy B3 records conflict",
  };
  return titles[issueType] || issueType || "Audit finding";
}
function impactFor(issueType: string) {
  if (/Message/.test(issueType)) return "Outreach may be blocked, unclear, or less effective until reviewed.";
  if (/B3|InoFit|Missing Data/.test(issueType)) return "Missing intelligence can weaken prioritization and downstream recommendations.";
  if (/Brief|Refresh/.test(issueType)) return "The next-action guidance may no longer reflect current CRM data.";
  if (/Company Match/.test(issueType)) return "Lead and company context may be incomplete or attributed to the wrong account.";
  return "This finding can reduce confidence in the affected CRM workflow.";
}
function routeFor(row: any, subtype: string) {
  if (/Message/.test(row.issue_type)) return { page: "conversations", label: "Open conversation", available: true };
  if (row.entity_type === "meeting") return { page: "meetings", label: "Open meeting", available: true };
  if (/proposal|artifact|deck/i.test(`${row.issue_type} ${row.reason} ${row.recommended_action}`)) return { page: "proposals", label: "Open proposal", available: true };
  if (/B3/.test(row.issue_type) || row.issue_type === "Needs Company InoFit" || row.entity_type === "company") return { page: "companyProfile", label: "Open company", available: true };
  if (subtype === "missing_p3" || /Lead Entry InoFit/.test(row.issue_type)) return { page: "automation", label: "Open lead automation", available: true };
  if (row.entity_type === "lead") return { page: "profile", label: "Open lead", available: true };
  return { page: "", label: "Manual review", available: false };
}
function entityKey(entityType: string, entityId: number | null) { return `${entityType}:${entityId ?? "none"}`; }
function findingKey(item: any) { return `${entityKey(item.entity_type || item.entityType, item.entity_id ?? item.entityId ?? null)}:${item.issue_type || item.issueType}:${String(item.metadata?.subtype || "")}`; }
function findLifecycleMatch(item: AuditFinding) {
  const rows = intelligenceAuditRepo.listItems({ entityType: item.entityType, issueType: item.issueType }) as any[];
  const key = `${entityKey(item.entityType, item.entityId)}:${item.issueType}:${String(item.metadata?.subtype || "")}`;
  return rows.find((row) => findingKey(row) === key && ["open", "resolved", "ignored"].includes(row.status));
}
