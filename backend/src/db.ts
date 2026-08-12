import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";
import { migrateAccountBasedModel } from "./db/accountBasedMigration";
import { migrateIntelligenceAudit } from "./db/intelligenceAuditMigration";
import { migrateCommunicationEvents } from "./db/communicationEventsMigration";
import { migrateContentQualityChecks } from "./db/contentQualityChecksMigration";
import { migrateMeetingLifecycle } from "./db/meetingLifecycleMigration";
import { migrateSalesArtifacts } from "./db/salesArtifactsMigration";
import { migrateNotificationStates } from "./db/notificationStatesMigration";
import { migrateBattlefieldsFoundation } from "./db/battlefieldsMigration";
import { migrateBattlefieldsCommandSafety } from "./db/battlefieldsCommandSafetyMigration";
import { migrateDigitalTransformationDataFoundation } from "./db/digitalTransformationDataFoundationMigration";
import { migrateDigitalTransformationDataFoundationCorrective } from "./db/digitalTransformationDataFoundationCorrectiveMigration";

fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });

export const db = new Database(config.databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS google_tokens (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      access_token TEXT,
      refresh_token TEXT,
      scope TEXT,
      token_type TEXT,
      expiry_date INTEGER,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT '',
      priority_rank TEXT DEFAULT '',
      priority_score INTEGER DEFAULT 0,
      priority_level TEXT DEFAULT '',
      contact_category TEXT DEFAULT '',
      web_address TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      message_type TEXT DEFAULT '',
      msg TEXT DEFAULT '',
      platform TEXT DEFAULT '',
      date_msg_sent TEXT DEFAULT '',
      date_to_followup TEXT DEFAULT '',
      answer TEXT DEFAULT '',
      priority_action TEXT DEFAULT '',
      company TEXT DEFAULT '',
      job_title TEXT DEFAULT '',
      location TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      salutation_choice TEXT DEFAULT '',
      salutation_reason TEXT DEFAULT '',
      outreach_internal_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      google_sheet_row_index INTEGER,
      sync_status TEXT NOT NULL DEFAULT 'local',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS p3_analysis (
      lead_id INTEGER PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
      snapshot TEXT DEFAULT '',
      card TEXT DEFAULT '',
      confidence TEXT DEFAULT '',
      evidence_limitations TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS b3_analysis (
      lead_id INTEGER PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
      snapshot TEXT DEFAULT '',
      card TEXT DEFAULT '',
      confidence TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inofit_offers (
      lead_id INTEGER PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
      offer TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS outreach_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
      channel TEXT DEFAULT '',
      message TEXT DEFAULT '',
      event_type TEXT DEFAULT '',
      sent_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS followups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'due',
      linkedin_message TEXT DEFAULT '',
      email_message TEXT DEFAULT '',
      whatsapp_message TEXT DEFAULT '',
      sent_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      email TEXT DEFAULT '',
      starts_at TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 30,
      notes TEXT DEFAULT '',
      add_meet INTEGER NOT NULL DEFAULT 1,
      calendar_event_id TEXT DEFAULT '',
      meet_link TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      status TEXT NOT NULL,
      detail TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS lead_pdf_sources (
      lead_id INTEGER PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
      file_path TEXT NOT NULL,
      pdf_text TEXT DEFAULT '',
      parsed_json TEXT DEFAULT '',
      imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  addColumnIfMissing("leads", "salutation_choice", "TEXT DEFAULT ''");
  addColumnIfMissing("leads", "salutation_reason", "TEXT DEFAULT ''");
  addColumnIfMissing("leads", "outreach_internal_note", "TEXT DEFAULT ''");
  runMigration("2026-06-27-add-operational-indexes", () => {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
      CREATE INDEX IF NOT EXISTS idx_leads_priority_level ON leads(priority_level);
      CREATE INDEX IF NOT EXISTS idx_leads_priority_score ON leads(priority_score);
      CREATE INDEX IF NOT EXISTS idx_leads_date_msg_sent ON leads(date_msg_sent);
      CREATE INDEX IF NOT EXISTS idx_leads_date_to_followup ON leads(date_to_followup);
      CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
      CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(phone);
      CREATE INDEX IF NOT EXISTS idx_leads_linkedin_url ON leads(linkedin_url);
      CREATE INDEX IF NOT EXISTS idx_followups_lead_due_status ON followups(lead_id, due_date, status);
      CREATE INDEX IF NOT EXISTS idx_outreach_events_lead_sent ON outreach_events(lead_id, sent_at);
      CREATE INDEX IF NOT EXISTS idx_meetings_lead_starts ON meetings(lead_id, starts_at);
    `);
  });
  migrateAccountBasedModel(db);
  runMigration("2026-06-27-company-matching-v1", () => {
    addColumnIfMissing("companies", "aliases_json", "TEXT NOT NULL DEFAULT '[]'");
    addColumnIfMissing("leads", "company_match_status", "TEXT NOT NULL DEFAULT 'unknown'");
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_leads_company_match_status ON leads(company_match_status);
      CREATE INDEX IF NOT EXISTS idx_company_match_candidate_status ON company_match_candidates(status, confidence);
    `);
  });
  runMigration("2026-06-27-decision-brief-system-v1", () => {
    addColumnIfMissing("decision_briefs", "entity_type", "TEXT NOT NULL DEFAULT ''");
    addColumnIfMissing("decision_briefs", "entity_id", "INTEGER");
    addColumnIfMissing("decision_briefs", "meeting_id", "INTEGER REFERENCES meetings(id) ON DELETE CASCADE");
    addColumnIfMissing("decision_briefs", "severity", "TEXT NOT NULL DEFAULT 'none'");
    addColumnIfMissing("decision_briefs", "expires_at", "TEXT");
    addColumnIfMissing("decision_briefs", "snoozed_until", "TEXT");
    addColumnIfMissing("decision_briefs", "generated_at", "TEXT NOT NULL DEFAULT ''");
    addColumnIfMissing("decision_briefs", "source_hash", "TEXT NOT NULL DEFAULT ''");
    addColumnIfMissing("decision_briefs", "model", "TEXT NOT NULL DEFAULT 'deterministic'");
    addColumnIfMissing("decision_briefs", "prompt_version", "TEXT NOT NULL DEFAULT 'deterministic-v1'");
    db.exec(`
      UPDATE decision_briefs SET
        entity_type = CASE WHEN entity_type='' THEN scope_type ELSE entity_type END,
        entity_id = COALESCE(entity_id, lead_id, company_id, opportunity_id),
        generated_at = CASE WHEN generated_at='' THEN created_at ELSE generated_at END;
      CREATE INDEX IF NOT EXISTS idx_decision_briefs_entity ON decision_briefs(entity_type, entity_id, brief_type, status);
      CREATE INDEX IF NOT EXISTS idx_decision_briefs_hash ON decision_briefs(source_hash);
      CREATE INDEX IF NOT EXISTS idx_decision_briefs_visibility ON decision_briefs(status, snoozed_until, expires_at, importance);
      CREATE INDEX IF NOT EXISTS idx_decision_briefs_meeting ON decision_briefs(meeting_id, brief_type);
    `);
  });
  migrateIntelligenceAudit(db);
  migrateCommunicationEvents(db);
  migrateContentQualityChecks(db);
  migrateMeetingLifecycle(db);
  migrateSalesArtifacts(db);
  migrateBattlefieldsFoundation(db);
  migrateBattlefieldsCommandSafety(db);
  migrateNotificationStates(db);
  migrateDigitalTransformationDataFoundation(db);
  migrateDigitalTransformationDataFoundationCorrective(db);
}

export function getSetting(key: string, fallback = "") {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string) {
  db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, value);
}

export function logSync(action: string, status: string, detail = "") {
  db.prepare("INSERT INTO sync_logs (action, status, detail) VALUES (?, ?, ?)").run(
    action,
    status,
    detail
  );
}

function addColumnIfMissing(table: string, column: string, definition: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function runMigration(id: string, fn: () => void) {
  const applied = db.prepare("SELECT id FROM schema_migrations WHERE id = ?").get(id);
  if (applied) return;
  const tx = db.transaction(() => {
    fn();
    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(id);
  });
  tx();
}
