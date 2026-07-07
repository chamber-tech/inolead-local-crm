import type Database from "better-sqlite3";

const MIGRATION_ID = "2026-06-28-intelligence-audit-reprocessing-v1";

export function migrateIntelligenceAudit(db: Database.Database) {
  if (db.prepare("SELECT id FROM schema_migrations WHERE id=?").get(MIGRATION_ID)) return;
  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS intelligence_audit_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_type TEXT NOT NULL DEFAULT 'intelligence',
        scope TEXT NOT NULL DEFAULT 'all',
        status TEXT NOT NULL DEFAULT 'pending',
        started_at TEXT DEFAULT '', completed_at TEXT DEFAULT '',
        summary_json TEXT NOT NULL DEFAULT '{}', warnings_json TEXT NOT NULL DEFAULT '[]',
        errors_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS intelligence_audit_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id INTEGER NOT NULL REFERENCES intelligence_audit_runs(id) ON DELETE CASCADE,
        entity_type TEXT NOT NULL, entity_id INTEGER, entity_name TEXT NOT NULL DEFAULT '',
        issue_type TEXT NOT NULL, severity TEXT NOT NULL DEFAULT 'medium', reason TEXT NOT NULL DEFAULT '',
        recommended_action TEXT NOT NULL DEFAULT '', safe_auto_fix_available INTEGER NOT NULL DEFAULT 0,
        requires_ai INTEGER NOT NULL DEFAULT 0, requires_user_confirmation INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL DEFAULT 'deterministic_audit', status TEXT NOT NULL DEFAULT 'open',
        metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS reprocessing_jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        audit_run_id INTEGER REFERENCES intelligence_audit_runs(id) ON DELETE SET NULL,
        scope TEXT NOT NULL DEFAULT 'selected', status TEXT NOT NULL DEFAULT 'pending',
        mode TEXT NOT NULL, selection_json TEXT NOT NULL DEFAULT '[]',
        started_at TEXT DEFAULT '', completed_at TEXT DEFAULT '', summary_json TEXT NOT NULL DEFAULT '{}',
        warnings_json TEXT NOT NULL DEFAULT '[]', errors_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS reprocessing_job_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id INTEGER NOT NULL REFERENCES reprocessing_jobs(id) ON DELETE CASCADE,
        audit_item_id INTEGER REFERENCES intelligence_audit_items(id) ON DELETE SET NULL,
        entity_type TEXT NOT NULL, entity_id INTEGER, action_type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending', result_summary TEXT NOT NULL DEFAULT '',
        warnings_json TEXT NOT NULL DEFAULT '[]', errors_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_audit_runs_status ON intelligence_audit_runs(status, created_at);
      CREATE INDEX IF NOT EXISTS idx_audit_items_run ON intelligence_audit_items(run_id, status, severity);
      CREATE INDEX IF NOT EXISTS idx_audit_items_entity ON intelligence_audit_items(entity_type, entity_id, issue_type);
      CREATE INDEX IF NOT EXISTS idx_jobs_status ON reprocessing_jobs(status, created_at);
      CREATE INDEX IF NOT EXISTS idx_job_items_job ON reprocessing_job_items(job_id, status);
    `);
    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(MIGRATION_ID);
  })();
}
