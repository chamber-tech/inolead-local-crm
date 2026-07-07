import type Database from "better-sqlite3";

export function migrateContentQualityChecks(db: Database.Database) {
  const migrationId = "2026-06-30-content-quality-checks-v1";
  if (db.prepare("SELECT id FROM schema_migrations WHERE id=?").get(migrationId)) return;

  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS content_quality_checks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content_type TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        related_content_id INTEGER,
        content_hash TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'not_checked'
          CHECK (status IN ('passed', 'warning', 'blocked', 'not_checked')),
        score INTEGER CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
        issues_json TEXT NOT NULL DEFAULT '[]',
        warnings_json TEXT NOT NULL DEFAULT '[]',
        suggestions_json TEXT NOT NULL DEFAULT '[]',
        blocked_reasons_json TEXT NOT NULL DEFAULT '[]',
        confidence TEXT NOT NULL DEFAULT '',
        checked_by TEXT NOT NULL DEFAULT 'deterministic'
          CHECK (checked_by IN ('deterministic', 'ai', 'mixed')),
        checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_content_quality_entity
        ON content_quality_checks(entity_type, entity_id, checked_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_content_quality_related
        ON content_quality_checks(related_content_id, checked_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_content_quality_status
        ON content_quality_checks(status, content_type, checked_at DESC);
      CREATE INDEX IF NOT EXISTS idx_content_quality_hash
        ON content_quality_checks(content_hash, checked_by, checked_at DESC);
    `);
    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(migrationId);
  })();
}
