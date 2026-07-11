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
        item.source || "deterministic_audit", JSON.stringify(item.metadata || {}), existing.id);
      return existing.id;
    }
    if (existing) {
      db.prepare(`UPDATE intelligence_audit_items SET run_id=?, entity_name=?, severity=?, reason=?, recommended_action=?,
        safe_auto_fix_available=?, requires_ai=?, requires_user_confirmation=?, source=?, status=?, metadata_json=?,
        updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(runId, item.entityName, item.severity, item.reason, item.recommendedAction,
        item.safeAutoFixAvailable ? 1 : 0, item.requiresAi ? 1 : 0, item.requiresUserConfirmation ? 1 : 0,
        item.source || "deterministic_audit", item.issueType === "OK" ? "resolved" : "open",
        JSON.stringify({ ...(existing.metadata || {}), ...(item.metadata || {}), reopenedByRunId: runId }), existing.id);
      return existing.id;
    }
    const result = db.prepare(`INSERT INTO intelligence_audit_items
      (run_id, entity_type, entity_id, entity_name, issue_type, severity, reason, recommended_action,
       safe_auto_fix_available, requires_ai, requires_user_confirmation, source, status, metadata_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(runId, item.entityType, item.entityId,
      item.entityName, item.issueType, item.severity, item.reason, item.recommendedAction,
      item.safeAutoFixAvailable ? 1 : 0, item.requiresAi ? 1 : 0, item.requiresUserConfirmation ? 1 : 0,
      item.source || "deterministic_audit", item.issueType === "OK" ? "resolved" : "open", JSON.stringify(item.metadata || {}));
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
  setItemStatus(id: number, status: "open" | "resolved" | "ignored") {
    db.prepare("UPDATE intelligence_audit_items SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status, id);
    return this.getItem(id);
  }
};

function json(value: string, fallback: unknown) { try { return JSON.parse(value || ""); } catch { return fallback; } }
function mapRun(row: any) { return { ...row, summary: json(row.summary_json, {}), warnings: json(row.warnings_json, []), errors: json(row.errors_json, []) }; }
function mapItem(row: any) { return { ...row, safe_auto_fix_available: Boolean(row.safe_auto_fix_available), requires_ai: Boolean(row.requires_ai), requires_user_confirmation: Boolean(row.requires_user_confirmation), metadata: json(row.metadata_json, {}) }; }
function entityKey(entityType: string, entityId: number | null) { return `${entityType}:${entityId ?? "none"}`; }
function findingKey(item: any) { return `${entityKey(item.entity_type || item.entityType, item.entity_id ?? item.entityId ?? null)}:${item.issue_type || item.issueType}:${String(item.metadata?.subtype || "")}`; }
function findLifecycleMatch(item: AuditFinding) {
  const rows = intelligenceAuditRepo.listItems({ entityType: item.entityType, issueType: item.issueType }) as any[];
  const key = `${entityKey(item.entityType, item.entityId)}:${item.issueType}:${String(item.metadata?.subtype || "")}`;
  return rows.find((row) => findingKey(row) === key && ["open", "resolved", "ignored"].includes(row.status));
}
