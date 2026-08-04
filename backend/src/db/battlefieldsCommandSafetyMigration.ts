import type Database from "better-sqlite3";

export const BATTLEFIELDS_COMMAND_SAFETY_MIGRATION_ID = "2026-08-04-battlefields-command-safety-v1";

export const battlefieldCommandCapabilities = [
  "reads",
  "stage_commands",
  "mapping_resolution",
  "compatibility_adapters",
  "external_executors"
] as const;

export type BattleFieldCommandCapability = typeof battlefieldCommandCapabilities[number];

export function migrateBattlefieldsCommandSafety(database: Database.Database) {
  const applied = database.prepare("SELECT id FROM schema_migrations WHERE id=?")
    .get(BATTLEFIELDS_COMMAND_SAFETY_MIGRATION_ID);
  if (applied) return commandSafetyStats(database);

  database.transaction(() => {
    database.exec(`
      CREATE TABLE IF NOT EXISTS battlefield_command_activation (
        capability TEXT PRIMARY KEY
          CHECK (capability IN ('reads','stage_commands','mapping_resolution','compatibility_adapters','external_executors')),
        enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
        version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
        updated_by TEXT NOT NULL DEFAULT '',
        actor_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS action_request_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action_request_id INTEGER NOT NULL REFERENCES action_requests(id) ON DELETE RESTRICT,
        attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),
        command_type TEXT NOT NULL,
        actor_json TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL CHECK (status IN ('executing','completed','failed')),
        expected_state_json TEXT NOT NULL DEFAULT '{}',
        result_code TEXT NOT NULL DEFAULT '',
        failure_code TEXT NOT NULL DEFAULT '',
        failure_message TEXT NOT NULL DEFAULT '',
        execution_token TEXT NOT NULL UNIQUE,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        started_at TEXT NOT NULL,
        completed_at TEXT DEFAULT '',
        UNIQUE(action_request_id, attempt_number)
      );

      CREATE TABLE IF NOT EXISTS battlefield_command_audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        idempotency_key TEXT NOT NULL UNIQUE,
        command_type TEXT NOT NULL,
        target_entity_type TEXT NOT NULL,
        target_entity_id INTEGER NOT NULL,
        actor_json TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL CHECK (status IN ('completed','failed')),
        expected_state_json TEXT NOT NULL DEFAULT '{}',
        result_code TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_action_request_attempts_request
        ON action_request_attempts(action_request_id, attempt_number DESC);
      CREATE INDEX IF NOT EXISTS idx_command_audit_target
        ON battlefield_command_audit(target_entity_type, target_entity_id, created_at DESC);
    `);

    addColumn(database, "action_requests", "created_actor_json", "TEXT NOT NULL DEFAULT '{}'");
    addColumn(database, "action_requests", "confirmed_actor_json", "TEXT NOT NULL DEFAULT '{}'");
    addColumn(database, "action_requests", "command_source", "TEXT NOT NULL DEFAULT 'legacy_local'");
    addColumn(database, "action_requests", "expected_state_json", "TEXT NOT NULL DEFAULT '{}'");

    const insertActivation = database.prepare(`INSERT OR IGNORE INTO battlefield_command_activation
      (capability, enabled, version, updated_by, actor_json) VALUES (?, ?, 0, 'migration_default', '{}')`);
    insertActivation.run("reads", 1);
    insertActivation.run("stage_commands", 0);
    insertActivation.run("mapping_resolution", 0);
    insertActivation.run("compatibility_adapters", 0);
    insertActivation.run("external_executors", 0);

    database.prepare("INSERT INTO schema_migrations (id) VALUES (?)")
      .run(BATTLEFIELDS_COMMAND_SAFETY_MIGRATION_ID);
  })();

  return commandSafetyStats(database);
}

export function commandSafetyStats(database: Database.Database) {
  return {
    activationRows: scalar(database, "SELECT COUNT(*) AS count FROM battlefield_command_activation"),
    enabledControlledWrites: scalar(database, `SELECT COUNT(*) AS count FROM battlefield_command_activation
      WHERE capability!='reads' AND enabled=1`),
    attempts: scalar(database, "SELECT COUNT(*) AS count FROM action_request_attempts"),
    auditEntries: scalar(database, "SELECT COUNT(*) AS count FROM battlefield_command_audit")
  };
}

function addColumn(database: Database.Database, table: string, column: string, definition: string) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function scalar(database: Database.Database, sql: string) {
  return Number((database.prepare(sql).get() as { count: number }).count || 0);
}
