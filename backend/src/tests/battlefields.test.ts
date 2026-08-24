import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { BATTLEFIELDS_MIGRATION_ID, getBattlefieldsMigrationStats,
  migrateBattlefieldsFoundation } from "../db/battlefieldsMigration";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { createBattlefieldsCommandSafetyStore } from "../db/repositories/battlefieldsCommandSafety.store";
import { createArtifactVersioningStore } from "../db/repositories/artifactVersioning.store";
import { BattleFieldStoreError, createBattlefieldsStore } from "../db/repositories/battlefields.store";
import { BattleFieldCommandError, createBattlefieldsCommands } from "../services/battlefields.commands";

test("BattleFields migration is additive, idempotent, deterministic, and referentially valid", () => {
  const database = fixtureDatabase();
  const before = legacyCounts(database);
  const first = migrateBattlefieldsFoundation(database);
  const afterFirst = legacyCounts(database);
  const second = migrateBattlefieldsFoundation(database);
  const afterSecond = legacyCounts(database);

  for (const [table, beforeCount] of Object.entries(before)) {
    assert(Number(afterFirst[table]) >= Number(beforeCount), `${table} row count must not decrease`);
  }
  assert.equal(row(database, "SELECT COUNT(*) AS count FROM communication_events WHERE id IN (1,2)").count, 2,
    "all original communication events must remain present");
  assert.deepEqual(afterSecond, afterFirst, "second migration run must not change legacy fixture counts");
  assert.deepEqual(second, first, "second migration run must not duplicate BattleFields or mapping issues");
  assert.equal(first.battlefields, 2);
  assert.equal(first.mappedMeetings, 1);
  assert.equal(first.unmappedMeetings, 1);
  assert.equal(first.mappedArtifacts, 1);
  assert.equal(first.unmappedArtifacts, 1);
  assert.equal(first.reviewRequiredSeeds, 1);
  assert.equal(row(database, "SELECT COUNT(*) AS count FROM schema_migrations WHERE id=?", BATTLEFIELDS_MIGRATION_ID).count, 1);
  assert.equal((database.pragma("foreign_key_check") as unknown[]).length, 0);

  const indexes = new Set((database.prepare(`SELECT name FROM sqlite_master WHERE type='index'`).all() as any[]).map((row) => row.name));
  for (const required of ["idx_battlefields_lead", "idx_battlefields_company", "idx_battlefields_opportunity",
    "idx_communication_events_battlefield_time", "idx_meetings_battlefield", "idx_sales_artifacts_battlefield"]) {
    assert(indexes.has(required), `missing index ${required}`);
  }

  assert.equal(row(database, "SELECT battlefield_id AS id FROM communication_events WHERE id=1").id, 1);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM communication_events WHERE id=2").id, null);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM meetings WHERE id=1").id, 1);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM meetings WHERE id=2").id, null);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM sales_artifacts WHERE id=1").id, 1);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM sales_artifacts WHERE id=2").id, null);
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM battlefield_mapping_issues
    WHERE entity_type='lead' AND entity_id=2 AND ambiguity_reason='multiple_valid_opportunities'`).count, 1);
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM battlefield_mapping_issues
    WHERE entity_type='communication_event' AND entity_id=2`).count, 1);

  assert.throws(() => database.prepare("DELETE FROM leads WHERE id=1").run(), /FOREIGN KEY constraint failed/);
  assert.throws(() => database.prepare("DELETE FROM companies WHERE id=1").run(), /FOREIGN KEY constraint failed/);
  assert.throws(() => database.prepare("DELETE FROM opportunities WHERE id=1").run(), /FOREIGN KEY constraint failed/);
  database.close();
});

test("BattleField identity uses the complete Triple and rejects invalid relationships", () => {
  const database = migratedFixture();
  const store = createBattlefieldsStore(database);
  database.prepare("INSERT INTO opportunities (id, company_id, title) VALUES (5,1,'New Scope'),(6,1,'Second Scope')").run();
  database.prepare("INSERT INTO opportunity_leads (opportunity_id, lead_id) VALUES (5,5),(6,5)").run();

  const first = store.createFromIdentity({ leadId: 5, companyId: 1, opportunityId: 5 });
  const same = store.createFromIdentity({ leadId: 5, companyId: 1, opportunityId: 5 });
  const different = store.createFromIdentity({ leadId: 5, companyId: 1, opportunityId: 6 });
  assert.equal(first.created, true);
  assert.equal(same.created, false);
  assert.equal(same.battlefield?.id, first.battlefield?.id);
  assert.notEqual(different.battlefield?.id, first.battlefield?.id);
  assert.equal(store.getByIdentity(5, 1, 5)?.id, first.battlefield?.id);

  assertStoreError(() => store.createFromIdentity({ leadId: 999, companyId: 1, opportunityId: 5 }), "NOT_FOUND");
  assertStoreError(() => store.createFromIdentity({ leadId: 5, companyId: 999, opportunityId: 5 }), "NOT_FOUND");
  assertStoreError(() => store.createFromIdentity({ leadId: 5, companyId: 1, opportunityId: 999 }), "NOT_FOUND");
  assertStoreError(() => store.createFromIdentity({ leadId: 5, companyId: 2, opportunityId: 5 }), "RELATIONSHIP_INVALID");
  database.prepare("INSERT INTO leads (id,name) VALUES (7,'Unlinked')").run();
  assertStoreError(() => store.createFromIdentity({ leadId: 7, companyId: 1, opportunityId: 5 }), "RELATIONSHIP_INVALID");
  database.close();
});

test("Stage suggestions are read-only and confirmed Action Requests execute exactly once", () => {
  const database = migratedFixture();
  activate(database, "stage_commands");
  const commands = createBattlefieldsCommands(database);
  const battlefield = commands.store.getByIdentity(1, 1, 1)!;
  const originalOpportunityStage = row(database, "SELECT stage FROM opportunities WHERE id=1").stage;
  database.prepare(`UPDATE communication_events SET is_current_draft=0 WHERE id=1`).run();
  database.prepare(`INSERT INTO communication_events (
    lead_id, company_id, battlefield_id, type, channel, direction, status, body, sent_at, source, created_at, updated_at
  ) VALUES (1,1,?,'outreach_sent','email','outbound','sent','Reviewed outreach','2099-08-04T09:00:00.000Z',
    'battlefields_test','2099-08-04T09:00:00.000Z','2099-08-04T09:00:00.000Z')`).run(battlefield.id);

  const beforeSuggestion = commands.store.getById(battlefield.id)!;
  const suggestion = commands.getStageSuggestion(battlefield.id);
  assert.equal(suggestion?.suggestedStage, "Awaiting Reply");
  assert.equal(suggestion?.requiresConfirmation, true);
  assert.equal(commands.store.getById(battlefield.id)?.lifecycleStage, beforeSuggestion.lifecycleStage,
    "suggestion generation must not mutate Stage");

  const proposed = commands.createStageActionRequest(battlefield.id, {
    proposedStage: "Awaiting Reply",
    reason: "Reviewed sent outreach is awaiting a reply.",
    idempotencyKey: "test-stage-change-1",
    actor: "test_user"
  });
  assert.throws(() => commands.createStageActionRequest(battlefield.id, {
    proposedStage: "Lost", reason: "Different payload", idempotencyKey: "test-stage-change-1", actor: "test_user"
  }), (error: unknown) => error instanceof BattleFieldCommandError && error.code === "IDEMPOTENCY_KEY_CONFLICT");
  const confirmed = commands.confirmActionRequest(proposed.actionRequest!.id, { actor: "test_user" });
  assert.equal(confirmed.battlefield?.lifecycleStage, "Awaiting Reply");
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE action_request_id=? AND type='battlefield_stage_changed'`, proposed.actionRequest!.id).count, 1);

  const replay = commands.confirmActionRequest(proposed.actionRequest!.id, { actor: "test_user" });
  assert.equal(replay.replayed, true);
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE action_request_id=? AND type='battlefield_stage_changed'`, proposed.actionRequest!.id).count, 1);
  assert.equal(row(database, "SELECT stage FROM opportunities WHERE id=1").stage, originalOpportunityStage,
    "Opportunity commercial Stage must not be synchronized");
  assert.equal(row(database, `SELECT json_extract(metadata_json,'$.newStage') AS stage
    FROM communication_events WHERE action_request_id=?`, proposed.actionRequest!.id).stage, "Awaiting Reply");
  database.close();
});

test("ignored and cancelled Action Requests never mutate BattleField Stage", () => {
  const database = migratedFixture();
  activate(database, "stage_commands");
  const commands = createBattlefieldsCommands(database);
  const battlefield = commands.store.getByIdentity(1, 1, 1)!;
  const initial = battlefield.lifecycleStage;
  const ignored = commands.createStageActionRequest(battlefield.id, {
    proposedStage: "Lost", reason: "Manual suggestion only", idempotencyKey: "test-ignore-1", actor: "test_user"
  }).actionRequest!;
  commands.ignoreActionRequest(ignored.id, "test_user");
  const cancelled = commands.createStageActionRequest(battlefield.id, {
    proposedStage: "Meeting Held", reason: "Manual suggestion only", idempotencyKey: "test-cancel-1", actor: "test_user"
  }).actionRequest!;
  commands.cancelActionRequest(cancelled.id, "test_user");
  assert.equal(commands.store.getById(battlefield.id)?.lifecycleStage, initial);
  assert.equal(commands.store.getActionRequest(ignored.id)?.status, "ignored");
  assert.equal(commands.store.getActionRequest(cancelled.id)?.status, "cancelled");
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE action_request_id IN (?,?) AND type='battlefield_stage_changed'`, ignored.id, cancelled.id).count, 0);
  database.close();
});

test("Artifact edits, regeneration, and rollback create immutable versions and invalidate quality cache", () => {
  const database = migratedFixture();
  const versions = createArtifactVersioningStore(database);
  database.prepare(`UPDATE sales_artifacts SET quality_status_cache='blocked', latest_quality_check_id=1 WHERE id=1`).run();
  const edit = versions.save(1, { content: { body: "Edited" }, markdownContent: "Edited", contentFormat: "plain_text",
    triggerReason: "manual_edit", createdBy: "test_user" })!;
  const regeneration = versions.save(1, { content: { body: "Regenerated" }, markdownContent: "Regenerated",
    contentFormat: "structured_blocks", triggerReason: "section_regeneration", createdBy: "test_user" })!;
  const rollback = versions.rollback(1, 1, { createdBy: "test_user" })!;
  const rows = database.prepare(`SELECT id, version_number AS versionNumber, parent_version_id AS parentVersionId,
    trigger_reason AS triggerReason FROM artifact_versions WHERE artifact_id=1 ORDER BY version_number`).all() as any[];
  assert.equal(rows.length, 4);
  assert.equal(edit.versionNumber, 2);
  assert.equal(regeneration.versionNumber, 3);
  assert.equal(rollback.versionNumber, 4);
  assert.equal(rollback.parentVersionId, 1);
  assert.equal(rollback.triggerReason, "rollback");
  const artifact = database.prepare(`SELECT current_version_id AS currentVersionId,
    quality_status_cache AS qualityStatus, latest_quality_check_id AS qualityCheckId,
    markdown_content AS markdownContent FROM sales_artifacts WHERE id=1`).get() as any;
  assert.equal(artifact.currentVersionId, rollback.id);
  assert.equal(artifact.qualityStatus, "not_checked");
  assert.equal(artifact.qualityCheckId, null);
  assert.equal(artifact.markdownContent, "Legacy version");
  assert.equal(row(database, "SELECT COUNT(*) AS count FROM artifact_exports WHERE artifact_id=1").count, 1);
  assert.throws(() => database.prepare("UPDATE sales_artifacts SET quality_status_cache='true' WHERE id=1").run(), /CHECK constraint failed/);
  database.close();
});

test("disposable validation aggregates", () => {
  const database = fixtureDatabase();
  const before = aggregateCounts(database);
  const first = migrateBattlefieldsFoundation(database);
  const afterFirst = aggregateCounts(database);
  const second = migrateBattlefieldsFoundation(database);
  const afterSecond = aggregateCounts(database);
  assert.deepEqual(afterSecond, afterFirst);
  assert.equal((database.pragma("foreign_key_check") as unknown[]).length, 0);
  console.log("BATTLEFIELDS_TEST_AGGREGATES", JSON.stringify({ before, afterFirst, afterSecond, migration: first,
    secondRunStable: JSON.stringify(first) === JSON.stringify(second), foreignKeyViolations: 0 }));
  database.close();
});

function migratedFixture() {
  const database = fixtureDatabase();
  migrateBattlefieldsFoundation(database);
  migrateBattlefieldsCommandSafety(database);
  return database;
}

function activate(database: Database.Database, capability: "stage_commands") {
  createBattlefieldsCommandSafetyStore(database).changeActivation({ capability, enabled: true,
    expectedEnabled: false, expectedVersion: 0, idempotencyKey: `activate-${capability}`,
    confirmed: true, actor: "test_user", reason: "Synthetic test activation" });
}

function fixtureDatabase() {
  const database = new Database(":memory:");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '', platform TEXT DEFAULT '', msg TEXT DEFAULT '', primary_company_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE companies (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE, website TEXT DEFAULT '', domain TEXT DEFAULT '', linkedin_url TEXT DEFAULT '',
      country TEXT DEFAULT '', city TEXT DEFAULT '', industry TEXT DEFAULT '', status TEXT DEFAULT 'active');
    CREATE TABLE opportunities (id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, title TEXT NOT NULL, description TEXT DEFAULT '',
      stage TEXT NOT NULL DEFAULT 'discovery', status TEXT NOT NULL DEFAULT 'open', estimated_value REAL,
      currency TEXT DEFAULT '', confidence TEXT DEFAULT '');
    CREATE TABLE opportunity_leads (opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE, relationship_role TEXT DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(opportunity_id,lead_id));
    CREATE TABLE p3_analysis (lead_id INTEGER PRIMARY KEY, snapshot TEXT DEFAULT '', card TEXT DEFAULT '');
    CREATE TABLE b3_analysis (lead_id INTEGER PRIMARY KEY, snapshot TEXT DEFAULT '', card TEXT DEFAULT '');
    CREATE TABLE b3_profiles (id INTEGER PRIMARY KEY, company_id INTEGER, snapshot TEXT DEFAULT '', card TEXT DEFAULT '');
    CREATE TABLE inofit_offers (id INTEGER PRIMARY KEY, scope_type TEXT, lead_id INTEGER, company_id INTEGER,
      offer TEXT DEFAULT '', status TEXT DEFAULT 'active', updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE communication_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, type TEXT NOT NULL, channel TEXT NOT NULL DEFAULT '',
      direction TEXT NOT NULL DEFAULT 'internal', status TEXT NOT NULL DEFAULT 'recorded', subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual',
      metadata_json TEXT NOT NULL DEFAULT '{}', sent_at TEXT DEFAULT '', reply_to_event_id INTEGER,
      replaced_event_id INTEGER, is_current_draft INTEGER NOT NULL DEFAULT 0, requires_response INTEGER NOT NULL DEFAULT 0,
      next_action TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE meetings (
      id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, title TEXT NOT NULL,
      starts_at TEXT NOT NULL, status TEXT DEFAULT 'scheduled', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE meeting_source_events (id INTEGER PRIMARY KEY AUTOINCREMENT,
      meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
      communication_event_id INTEGER NOT NULL REFERENCES communication_events(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL DEFAULT 'source', UNIQUE(meeting_id,communication_event_id,relationship_type));
    CREATE TABLE content_quality_checks (
      id INTEGER PRIMARY KEY AUTOINCREMENT, content_type TEXT NOT NULL, entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL, related_content_id INTEGER, content_hash TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('passed','warning','blocked','not_checked')),
      checked_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE sales_artifacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, meeting_id INTEGER REFERENCES meetings(id) ON DELETE SET NULL,
      source_event_id INTEGER REFERENCES communication_events(id) ON DELETE SET NULL, artifact_type TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'requested', language TEXT NOT NULL DEFAULT 'English',
      tone TEXT NOT NULL DEFAULT 'executive', template_style TEXT NOT NULL DEFAULT 'minimal', brand_asset_id INTEGER,
      objective TEXT NOT NULL DEFAULT '', recommended_angle TEXT NOT NULL DEFAULT '', outline_json TEXT NOT NULL DEFAULT '[]',
      content_json TEXT NOT NULL DEFAULT '{}', markdown_content TEXT NOT NULL DEFAULT '', export_format TEXT DEFAULT '',
      file_path TEXT DEFAULT '', external_url TEXT DEFAULT '', metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE artifact_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, artifact_id INTEGER NOT NULL REFERENCES sales_artifacts(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL, content_json TEXT NOT NULL DEFAULT '{}', markdown_content TEXT NOT NULL DEFAULT '',
      change_note TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(artifact_id,version_number));
    CREATE TABLE artifact_exports (
      id INTEGER PRIMARY KEY AUTOINCREMENT, artifact_id INTEGER NOT NULL REFERENCES sales_artifacts(id) ON DELETE CASCADE,
      export_type TEXT NOT NULL DEFAULT '', file_path TEXT DEFAULT '', external_url TEXT DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);

    INSERT INTO companies (id,name,normalized_name) VALUES (1,'Alpha','alpha'),(2,'Beta','beta');
    INSERT INTO leads (id,name,primary_company_id) VALUES
      (1,'One',1),(2,'Two',1),(3,'Three',NULL),(4,'Four',2),(5,'Five',1);
    INSERT INTO opportunities (id,company_id,title,stage) VALUES
      (1,1,'Alpha Scope','discovery'),(2,1,'Alpha A','discovery'),(3,1,'Alpha B','discovery'),(4,2,'Beta Scope','discovery');
    INSERT INTO opportunity_leads (opportunity_id,lead_id) VALUES (1,1),(2,2),(3,2),(4,4);
    INSERT INTO communication_events (id,lead_id,company_id,type,channel,direction,status,body,source,is_current_draft,created_at)
      VALUES (1,1,1,'outreach_draft','email','outbound','draft','Draft','fixture',1,'2026-08-01T09:00:00.000Z'),
             (2,2,1,'outreach_sent','email','outbound','sent','Sent','fixture',0,'2026-08-01T10:00:00.000Z');
    INSERT INTO meetings (id,lead_id,company_id,title,starts_at) VALUES
      (1,1,1,'Mapped','2026-08-10T10:00:00.000Z'),(2,2,1,'Ambiguous','2026-08-11T10:00:00.000Z');
    INSERT INTO meeting_source_events (meeting_id,communication_event_id) VALUES (1,1),(2,2);
    INSERT INTO sales_artifacts (id,lead_id,company_id,meeting_id,source_event_id,artifact_type,title,content_json,markdown_content)
      VALUES (1,1,1,1,1,'proposal','Mapped','{"body":"Legacy"}','Legacy'),
             (2,2,1,2,2,'proposal','Ambiguous','{}','');
    INSERT INTO artifact_versions (id,artifact_id,version_number,content_json,markdown_content,change_note)
      VALUES (1,1,1,'{"body":"Legacy version"}','Legacy version','fixture');
    INSERT INTO artifact_exports (id,artifact_id,export_type) VALUES (1,1,'markdown');
    INSERT INTO content_quality_checks (id,content_type,entity_type,entity_id,related_content_id,content_hash,status)
      VALUES (1,'proposal','artifact',1,1,'fixture-hash','blocked');
  `);
  return database;
}

function legacyCounts(database: Database.Database) {
  return Object.fromEntries(["leads", "companies", "opportunities", "opportunity_leads", "communication_events",
    "meetings", "meeting_source_events", "sales_artifacts", "artifact_versions", "artifact_exports", "content_quality_checks"]
    .map((table) => [table, Number((database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as any).count)]));
}

function aggregateCounts(database: Database.Database) {
  const base = legacyCounts(database);
  const hasFoundation = Boolean(database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='battlefields'").get());
  return { ...base, ...(hasFoundation ? getBattlefieldsMigrationStats(database) : {}) };
}

function assertStoreError(operation: () => unknown, code: string) {
  assert.throws(operation, (error: unknown) => error instanceof BattleFieldStoreError && error.code === code);
}

function row(database: Database.Database, sql: string, ...params: unknown[]): any {
  return database.prepare(sql).get(...params) as any;
}
