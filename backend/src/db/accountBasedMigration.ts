import type Database from "better-sqlite3";

const MIGRATION_ID = "2026-06-27-account-based-intelligence-v1";

export function migrateAccountBasedModel(db: Database.Database) {
  const applied = db.prepare("SELECT id FROM schema_migrations WHERE id = ?").get(MIGRATION_ID);
  if (applied) return;

  db.transaction(() => {
    createAccountTables(db);
    addPrimaryCompanyColumn(db);
    backfillCompaniesAndRoles(db);
    migrateScopedInofit(db);
    backfillCompanyB3(db);
    backfillSourceEvidence(db);
    createAccountIndexes(db);
    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(MIGRATION_ID);
  })();
}

function createAccountTables(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE,
      website TEXT DEFAULT '',
      domain TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      country TEXT DEFAULT '',
      city TEXT DEFAULT '',
      industry TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS lead_company_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      role_title TEXT NOT NULL DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
      confidence TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      started_at TEXT DEFAULT '',
      ended_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(lead_id, company_id, role_title)
    );

    CREATE TABLE IF NOT EXISTS b3_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
      snapshot TEXT DEFAULT '',
      card TEXT DEFAULT '',
      confidence TEXT DEFAULT '',
      evidence_limitations TEXT DEFAULT '',
      source_lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      stage TEXT NOT NULL DEFAULT 'discovery',
      status TEXT NOT NULL DEFAULT 'open',
      estimated_value REAL,
      currency TEXT DEFAULT '',
      confidence TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS opportunity_leads (
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      relationship_role TEXT DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY(opportunity_id, lead_id)
    );

    CREATE TABLE IF NOT EXISTS source_evidence (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope_type TEXT NOT NULL CHECK (scope_type IN ('lead', 'company', 'opportunity')),
      lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE CASCADE,
      source_type TEXT NOT NULL DEFAULT '',
      title TEXT DEFAULT '',
      url TEXT DEFAULT '',
      excerpt TEXT DEFAULT '',
      confidence TEXT DEFAULT '',
      metadata_json TEXT DEFAULT '{}',
      observed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS company_match_candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      candidate_company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      proposed_company_name TEXT DEFAULT '',
      normalized_name TEXT DEFAULT '',
      confidence REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      signals_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      resolved_at TEXT DEFAULT '',
      UNIQUE(lead_id, candidate_company_id, normalized_name)
    );

    CREATE TABLE IF NOT EXISTS automation_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
      opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE SET NULL,
      run_type TEXT NOT NULL DEFAULT 'lead_intelligence',
      status TEXT NOT NULL DEFAULT 'pending',
      stage_summary_json TEXT DEFAULT '{}',
      warnings_json TEXT DEFAULT '[]',
      error_message TEXT DEFAULT '',
      started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completed_at TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS decision_briefs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope_type TEXT NOT NULL CHECK (scope_type IN ('lead', 'company', 'opportunity', 'daily')),
      lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE CASCADE,
      brief_type TEXT NOT NULL,
      title TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      payload_json TEXT DEFAULT '{}',
      importance TEXT NOT NULL DEFAULT 'medium' CHECK (importance IN ('critical', 'high', 'medium', 'low', 'hidden')),
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function addPrimaryCompanyColumn(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(leads)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "primary_company_id")) {
    db.exec("ALTER TABLE leads ADD COLUMN primary_company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL");
  }
}

function backfillCompaniesAndRoles(db: Database.Database) {
  const leads = db.prepare("SELECT id, company, job_title FROM leads WHERE trim(company) != ''").all() as Array<{
    id: number; company: string; job_title: string;
  }>;
  const insertCompany = db.prepare(`
    INSERT INTO companies (name, normalized_name) VALUES (?, ?)
    ON CONFLICT(normalized_name) DO NOTHING
  `);
  const getCompany = db.prepare("SELECT id FROM companies WHERE normalized_name = ?");
  const linkLead = db.prepare("UPDATE leads SET primary_company_id = COALESCE(primary_company_id, ?) WHERE id = ?");
  const insertRole = db.prepare(`
    INSERT INTO lead_company_roles (lead_id, company_id, role_title, is_primary, confidence, source)
    VALUES (?, ?, ?, 1, 'high', 'legacy_lead_company')
    ON CONFLICT(lead_id, company_id, role_title) DO UPDATE SET is_primary = 1
  `);

  for (const lead of leads) {
    if (!isSafeCompanyName(lead.company)) continue;
    const normalized = normalizeCompanyName(lead.company);
    insertCompany.run(cleanCompanyName(lead.company), normalized);
    const company = getCompany.get(normalized) as { id: number } | undefined;
    if (!company) continue;
    linkLead.run(company.id, lead.id);
    insertRole.run(lead.id, company.id, String(lead.job_title || "").trim());
  }
}

function migrateScopedInofit(db: Database.Database) {
  const currentExists = tableExists(db, "inofit_offers");
  const legacyExists = tableExists(db, "inofit_offers_legacy");
  const currentColumns = currentExists
    ? db.prepare("PRAGMA table_info(inofit_offers)").all() as Array<{ name: string }>
    : [];
  const alreadyScoped = currentColumns.some((column) => column.name === "scope_type");

  if (currentExists && !alreadyScoped && !legacyExists) {
    db.exec("ALTER TABLE inofit_offers RENAME TO inofit_offers_legacy");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS inofit_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope_type TEXT NOT NULL CHECK (scope_type IN ('company', 'lead_entry', 'opportunity')),
      lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE CASCADE,
      offer TEXT DEFAULT '',
      confidence TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  if (tableExists(db, "inofit_offers_legacy")) {
    db.exec(`
      INSERT OR IGNORE INTO inofit_offers (scope_type, lead_id, company_id, offer, updated_at)
      SELECT 'lead_entry', legacy.lead_id, leads.primary_company_id, legacy.offer, legacy.updated_at
      FROM inofit_offers_legacy legacy
      JOIN leads ON leads.id = legacy.lead_id;
    `);
  }
}

function backfillCompanyB3(db: Database.Database) {
  const rows = db.prepare(`
    SELECT l.primary_company_id AS company_id, b.lead_id, b.snapshot, b.card, b.confidence, b.updated_at
    FROM b3_analysis b
    JOIN leads l ON l.id = b.lead_id
    WHERE l.primary_company_id IS NOT NULL AND (trim(b.snapshot) != '' OR trim(b.card) != '')
    ORDER BY b.updated_at DESC, b.lead_id DESC
  `).all() as Array<any>;
  const groups = new Map<number, Array<any>>();
  for (const row of rows) groups.set(row.company_id, [...(groups.get(row.company_id) || []), row]);
  const insert = db.prepare(`
    INSERT INTO b3_profiles (company_id, snapshot, card, confidence, source_lead_id, status, updated_at)
    VALUES (?, ?, ?, ?, ?, 'migrated', ?)
    ON CONFLICT(company_id) DO NOTHING
  `);
  for (const [companyId, candidates] of groups) {
    const distinct = new Set(candidates.map((row) => `${String(row.snapshot || "").trim()}\u0000${String(row.card || "").trim()}`));
    if (distinct.size !== 1) continue;
    const source = candidates[0];
    insert.run(companyId, source.snapshot || "", source.card || "", source.confidence || "", source.lead_id, source.updated_at);
  }
}

function backfillSourceEvidence(db: Database.Database) {
  db.exec(`
    INSERT INTO source_evidence (
      scope_type, lead_id, company_id, source_type, title, url, excerpt, confidence, metadata_json, observed_at
    )
    SELECT
      'lead', sources.lead_id, leads.primary_company_id, 'pdf_profile', 'Imported lead profile PDF',
      sources.file_path, substr(sources.pdf_text, 1, 2000),
      CASE WHEN trim(sources.pdf_text) != '' THEN 'high' ELSE 'low' END,
      json_object('legacy_table', 'lead_pdf_sources'), sources.imported_at
    FROM lead_pdf_sources sources
    JOIN leads ON leads.id = sources.lead_id;
  `);
}

function createAccountIndexes(db: Database.Database) {
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_leads_primary_company ON leads(primary_company_id);
    CREATE INDEX IF NOT EXISTS idx_companies_domain ON companies(domain);
    CREATE INDEX IF NOT EXISTS idx_companies_status ON companies(status);
    CREATE INDEX IF NOT EXISTS idx_lead_company_roles_company ON lead_company_roles(company_id, is_primary);
    CREATE INDEX IF NOT EXISTS idx_b3_profiles_company ON b3_profiles(company_id);
    CREATE INDEX IF NOT EXISTS idx_opportunities_company_stage ON opportunities(company_id, stage, status);
    CREATE INDEX IF NOT EXISTS idx_opportunity_leads_lead ON opportunity_leads(lead_id);
    CREATE INDEX IF NOT EXISTS idx_source_evidence_scope ON source_evidence(scope_type, lead_id, company_id, opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_company_match_lead_status ON company_match_candidates(lead_id, status);
    CREATE INDEX IF NOT EXISTS idx_automation_runs_scope ON automation_runs(lead_id, company_id, opportunity_id, status);
    CREATE INDEX IF NOT EXISTS idx_decision_briefs_scope ON decision_briefs(scope_type, lead_id, company_id, opportunity_id, status);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_inofit_company_scope ON inofit_offers(company_id) WHERE scope_type = 'company';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_inofit_lead_entry_scope ON inofit_offers(lead_id, company_id) WHERE scope_type = 'lead_entry';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_inofit_opportunity_scope ON inofit_offers(opportunity_id) WHERE scope_type = 'opportunity';
  `);
}

export function normalizeCompanyName(value: string) {
  return cleanCompanyName(value)
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanCompanyName(value: string) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function isSafeCompanyName(value: string) {
  const clean = cleanCompanyName(value);
  if (clean.length < 2 || clean.length > 180) return false;
  return !/^(?:-|n\/?a|none|null|unknown|not set|not found|not identified|not publicly identified|نامشخص|مشخص نیست)$/i.test(clean);
}

function tableExists(db: Database.Database, name: string) {
  return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));
}
