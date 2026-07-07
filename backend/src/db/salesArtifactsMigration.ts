import type Database from "better-sqlite3";

const MIGRATION_ID = "2026-06-30-sales-artifacts-v1";

export function migrateSalesArtifacts(db: Database.Database) {
  if (db.prepare("SELECT id FROM schema_migrations WHERE id=?").get(MIGRATION_ID)) return;
  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS brand_assets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        scope_type TEXT NOT NULL DEFAULT 'global',
        scope_id INTEGER,
        logo_path TEXT DEFAULT '',
        logo_original_name TEXT DEFAULT '',
        primary_color TEXT DEFAULT '',
        secondary_color TEXT DEFAULT '',
        accent_color TEXT DEFAULT '',
        background_preference TEXT DEFAULT '',
        font_preference TEXT DEFAULT '',
        tone TEXT DEFAULT '',
        template_style TEXT DEFAULT '',
        footer_text TEXT DEFAULT '',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sales_artifacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
        company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
        meeting_id INTEGER REFERENCES meetings(id) ON DELETE SET NULL,
        source_event_id INTEGER REFERENCES communication_events(id) ON DELETE SET NULL,
        artifact_type TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'requested',
        language TEXT NOT NULL DEFAULT 'English',
        tone TEXT NOT NULL DEFAULT 'executive',
        template_style TEXT NOT NULL DEFAULT 'minimal',
        brand_asset_id INTEGER REFERENCES brand_assets(id) ON DELETE SET NULL,
        objective TEXT NOT NULL DEFAULT '',
        recommended_angle TEXT NOT NULL DEFAULT '',
        outline_json TEXT NOT NULL DEFAULT '[]',
        content_json TEXT NOT NULL DEFAULT '{}',
        markdown_content TEXT NOT NULL DEFAULT '',
        export_format TEXT DEFAULT '',
        file_path TEXT DEFAULT '',
        external_url TEXT DEFAULT '',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS artifact_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        artifact_id INTEGER NOT NULL REFERENCES sales_artifacts(id) ON DELETE CASCADE,
        version_number INTEGER NOT NULL,
        content_json TEXT NOT NULL DEFAULT '{}',
        markdown_content TEXT NOT NULL DEFAULT '',
        change_note TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(artifact_id, version_number)
      );

      CREATE TABLE IF NOT EXISTS artifact_exports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        artifact_id INTEGER NOT NULL REFERENCES sales_artifacts(id) ON DELETE CASCADE,
        export_type TEXT NOT NULL DEFAULT '',
        file_path TEXT DEFAULT '',
        external_url TEXT DEFAULT '',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_sales_artifacts_status ON sales_artifacts(status, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_sales_artifacts_lead ON sales_artifacts(lead_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_sales_artifacts_company ON sales_artifacts(company_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_sales_artifacts_meeting ON sales_artifacts(meeting_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_sales_artifacts_source_event ON sales_artifacts(source_event_id);
      CREATE INDEX IF NOT EXISTS idx_brand_assets_scope ON brand_assets(scope_type, scope_id);
      CREATE INDEX IF NOT EXISTS idx_artifact_versions_artifact ON artifact_versions(artifact_id, version_number DESC);
      CREATE INDEX IF NOT EXISTS idx_artifact_exports_artifact ON artifact_exports(artifact_id, created_at DESC);
    `);
    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(MIGRATION_ID);
  })();
}
