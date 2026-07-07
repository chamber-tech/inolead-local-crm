import { db } from "../../db";
import type { ReprocessingMode } from "../../types/audit";

export const reprocessingJobsRepo = {
  create(auditRunId: number | null, scope: string, mode: ReprocessingMode, itemIds: number[]) {
    const tx = db.transaction(() => {
      const result = db.prepare(`INSERT INTO reprocessing_jobs (audit_run_id, scope, mode, selection_json)
        VALUES (?, ?, ?, ?)`).run(auditRunId, scope, mode, JSON.stringify(itemIds));
      const jobId = Number(result.lastInsertRowid);
      const insert = db.prepare(`INSERT INTO reprocessing_job_items
        (job_id, audit_item_id, entity_type, entity_id, action_type)
        SELECT ?, id, entity_type, entity_id, issue_type FROM intelligence_audit_items WHERE id=?`);
      itemIds.forEach((id) => insert.run(jobId, id));
      return jobId;
    });
    return this.get(tx());
  },
  list() { return (db.prepare("SELECT * FROM reprocessing_jobs ORDER BY id DESC").all() as any[]).map(mapJob); },
  get(id: number) {
    const row = db.prepare("SELECT * FROM reprocessing_jobs WHERE id=?").get(id) as any;
    if (!row) return null;
    return { ...mapJob(row), items: db.prepare("SELECT * FROM reprocessing_job_items WHERE job_id=? ORDER BY id").all(id).map(mapJobItem) };
  },
  start(id: number) { db.prepare("UPDATE reprocessing_jobs SET status='running', started_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(id); },
  finish(id: number, summary: unknown, warnings: string[] = [], errors: string[] = []) {
    db.prepare(`UPDATE reprocessing_jobs SET status=?, completed_at=CURRENT_TIMESTAMP, summary_json=?, warnings_json=?, errors_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(errors.length ? "completed_with_errors" : "completed", JSON.stringify(summary), JSON.stringify(warnings), JSON.stringify(errors), id);
    return this.get(id);
  },
  updateItem(id: number, status: string, result: string, warnings: string[] = [], errors: string[] = []) {
    db.prepare(`UPDATE reprocessing_job_items SET status=?, result_summary=?, warnings_json=?, errors_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(status, result, JSON.stringify(warnings), JSON.stringify(errors), id);
  },
  cancel(id: number) { db.prepare("UPDATE reprocessing_jobs SET status='cancelled', completed_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(id); return this.get(id); }
};
function json(value: string, fallback: unknown) { try { return JSON.parse(value || ""); } catch { return fallback; } }
function mapJob(row: any) { return { ...row, selection: json(row.selection_json, []), summary: json(row.summary_json, {}), warnings: json(row.warnings_json, []), errors: json(row.errors_json, []) }; }
function mapJobItem(row: any) { return { ...row, warnings: json(row.warnings_json, []), errors: json(row.errors_json, []) }; }
