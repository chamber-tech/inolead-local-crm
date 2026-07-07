import type Database from "better-sqlite3";

const MIGRATION_ID = "2026-07-01-notification-states-v1";

export function migrateNotificationStates(db: Database.Database) {
  const applied = db.prepare("SELECT id FROM schema_migrations WHERE id=?").get(MIGRATION_ID);
  if (applied) return;

  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS notification_states (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        notification_key TEXT NOT NULL UNIQUE,
        entity_type TEXT DEFAULT '',
        entity_id INTEGER,
        status TEXT NOT NULL DEFAULT 'active',
        snoozed_until TEXT DEFAULT '',
        dismissed_at TEXT DEFAULT '',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_notification_states_key_status
        ON notification_states(notification_key, status);
      CREATE INDEX IF NOT EXISTS idx_notification_states_entity
        ON notification_states(entity_type, entity_id);
    `);
    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(MIGRATION_ID);
  })();
}
