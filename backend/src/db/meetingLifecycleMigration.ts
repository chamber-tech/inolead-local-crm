import type Database from "better-sqlite3";

const MIGRATION_ID = "2026-06-30-meeting-lifecycle-v1";

export function migrateMeetingLifecycle(db: Database.Database) {
  if (db.prepare("SELECT id FROM schema_migrations WHERE id=?").get(MIGRATION_ID)) return;

  db.transaction(() => {
    addColumn(db, "meetings", "company_id", "INTEGER REFERENCES companies(id) ON DELETE SET NULL");
    addColumn(db, "meetings", "source_communication_event_id", "INTEGER REFERENCES communication_events(id) ON DELETE SET NULL");
    addColumn(db, "meetings", "objective", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "meetings", "timezone", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "meetings", "meeting_type", "TEXT NOT NULL DEFAULT 'online'");
    addColumn(db, "meetings", "location", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "meetings", "attendees_json", "TEXT NOT NULL DEFAULT '[]'");
    addColumn(db, "meetings", "description", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "meetings", "internal_notes", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "meetings", "status", "TEXT NOT NULL DEFAULT 'scheduled'");
    addColumn(db, "meetings", "held_at", "TEXT DEFAULT ''");
    addColumn(db, "meetings", "updated_at", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "meetings", "invite_warning_ack", "INTEGER NOT NULL DEFAULT 0");

    db.exec(`
      CREATE TABLE IF NOT EXISTS meeting_summaries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
        company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
        result TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        needs_json TEXT NOT NULL DEFAULT '[]',
        pain_points_json TEXT NOT NULL DEFAULT '[]',
        objections_json TEXT NOT NULL DEFAULT '[]',
        questions_json TEXT NOT NULL DEFAULT '[]',
        answers_json TEXT NOT NULL DEFAULT '[]',
        promised_actions_json TEXT NOT NULL DEFAULT '[]',
        documents_requested_json TEXT NOT NULL DEFAULT '[]',
        buying_signals_json TEXT NOT NULL DEFAULT '[]',
        proposal_requested INTEGER NOT NULL DEFAULT 0,
        presentation_requested INTEGER NOT NULL DEFAULT 0,
        next_follow_up_date TEXT DEFAULT '',
        opportunity_stage TEXT DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        next_recommended_action TEXT NOT NULL DEFAULT '',
        source_transcript_id INTEGER REFERENCES meeting_transcripts(id) ON DELETE SET NULL,
        supersedes_summary_id INTEGER REFERENCES meeting_summaries(id) ON DELETE SET NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS meeting_brief_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        brief_id INTEGER REFERENCES decision_briefs(id) ON DELETE SET NULL,
        reviewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        user_notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'reviewed'
      );

      CREATE TABLE IF NOT EXISTS meeting_source_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        communication_event_id INTEGER NOT NULL REFERENCES communication_events(id) ON DELETE CASCADE,
        relationship_type TEXT NOT NULL DEFAULT 'source',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(meeting_id, communication_event_id, relationship_type)
      );

      CREATE TABLE IF NOT EXISTS meeting_transcripts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        source TEXT NOT NULL DEFAULT 'manual',
        status TEXT NOT NULL DEFAULT 'imported',
        imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        transcript_text TEXT DEFAULT '',
        selected_excerpts_json TEXT NOT NULL DEFAULT '[]',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        raw_storage_confirmed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      UPDATE meetings
      SET company_id = (SELECT primary_company_id FROM leads WHERE leads.id=meetings.lead_id)
      WHERE company_id IS NULL AND lead_id IS NOT NULL;
      UPDATE meetings SET updated_at=COALESCE(NULLIF(updated_at,''), created_at);

      INSERT OR IGNORE INTO meeting_source_events (meeting_id, communication_event_id, relationship_type)
      SELECT id, source_communication_event_id, 'source'
      FROM meetings WHERE source_communication_event_id IS NOT NULL;

      CREATE INDEX IF NOT EXISTS idx_meetings_company_starts ON meetings(company_id, starts_at);
      CREATE INDEX IF NOT EXISTS idx_meetings_status_starts ON meetings(status, starts_at);
      CREATE INDEX IF NOT EXISTS idx_meetings_source_event ON meetings(source_communication_event_id);
      CREATE INDEX IF NOT EXISTS idx_meeting_summaries_meeting_status ON meeting_summaries(meeting_id, status, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_meeting_brief_reviews_meeting ON meeting_brief_reviews(meeting_id, reviewed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_meeting_source_events_event ON meeting_source_events(communication_event_id);
      CREATE INDEX IF NOT EXISTS idx_meeting_transcripts_meeting ON meeting_transcripts(meeting_id, imported_at DESC);
    `);

    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(MIGRATION_ID);
  })();
}

function addColumn(db: Database.Database, table: string, column: string, definition: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
