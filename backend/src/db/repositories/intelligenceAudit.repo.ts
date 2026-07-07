import { db } from "../../db";
import type { AuditFinding } from "../../types/audit";

export const intelligenceAuditRepo = {
  createRun(scope: string, runType = "intelligence") {
    const result = db.prepare(`INSERT INTO intelligence_audit_runs (run_type, scope, status, started_at)
      VALUES (?, ?, 'running', CURRENT_TIMESTAMP)`).run(runType, scope);
    return Number(result.lastInsertRowid);
  },
  addItem(runId: number, item: AuditFinding) {
    const result = db.prepare(`INSERT INTO intelligence_audit_items
      (run_id, entity_type, entity_id, entity_name, issue_type, severity, reason, recommended_action,
       safe_auto_fix_available, requires_ai, requires_user_confirmation, source, metadata_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(runId, item.entityType, item.entityId,
      item.entityName, item.issueType, item.severity, item.reason, item.recommendedAction,
      item.safeAutoFixAvailable ? 1 : 0, item.requiresAi ? 1 : 0, item.requiresUserConfirmation ? 1 : 0,
      item.source || "deterministic_audit", JSON.stringify(item.metadata || {}));
    return Number(result.lastInsertRowid);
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
  setItemStatus(id: number, status: "resolved" | "ignored") {
    db.prepare("UPDATE intelligence_audit_items SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status, id);
    return this.getItem(id);
  }
};

function json(value: string, fallback: unknown) { try { return JSON.parse(value || ""); } catch { return fallback; } }
function mapRun(row: any) { return { ...row, summary: json(row.summary_json, {}), warnings: json(row.warnings_json, []), errors: json(row.errors_json, []) }; }
function mapItem(row: any) { return { ...row, safe_auto_fix_available: Boolean(row.safe_auto_fix_available), requires_ai: Boolean(row.requires_ai), requires_user_confirmation: Boolean(row.requires_user_confirmation), metadata: json(row.metadata_json, {}) }; }
