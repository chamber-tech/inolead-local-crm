import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import {
  classifySourceIntegrity,
  formatValidationError,
  LegacyDatabaseValidationError,
  runLegacyDatabaseValidation,
  type SourceFingerprint
} from "../scripts/battlefieldsLegacyValidation";

const repositoryRoot = path.resolve(__dirname, "../../..");

test("legacy-copy validation requires an explicit source path", async () => {
  await assert.rejects(
    runLegacyDatabaseValidation({ sourceDb: "", repositoryRoot }),
    (error: unknown) => error instanceof LegacyDatabaseValidationError && error.code === "SOURCE_REQUIRED"
  );
});

test("legacy-copy validation rejects a missing source without exposing its path", async () => {
  const privatePath = path.join(os.tmpdir(), "private-customer-name", "missing.sqlite");
  let thrown: unknown;
  try {
    await runLegacyDatabaseValidation({ sourceDb: privatePath, repositoryRoot });
  } catch (error) {
    thrown = error;
  }
  const output = JSON.stringify(formatValidationError(thrown));
  assert.match(output, /SOURCE_NOT_FOUND/);
  assert.doesNotMatch(output, /private-customer-name/);
});

test("legacy-copy validation rejects source-equals-destination", async () => {
  const fixture = createFixture();
  try {
    await assert.rejects(
      runLegacyDatabaseValidation({
        sourceDb: fixture.source,
        destinationDb: fixture.source,
        keepCopy: true,
        repositoryRoot
      }),
      (error: unknown) => error instanceof LegacyDatabaseValidationError && error.code === "SOURCE_DESTINATION_SAME"
    );
  } finally {
    fixture.cleanup();
  }
});

test("legacy-copy validation rejects databases in tracked source locations", async () => {
  const unsafe = path.join(repositoryRoot, "backend", "src", "db.ts");
  await assert.rejects(
    runLegacyDatabaseValidation({ sourceDb: unsafe, repositoryRoot }),
    (error: unknown) => error instanceof LegacyDatabaseValidationError && error.code === "SOURCE_IN_TRACKED_LOCATION"
  );
});

test("online backup validates first and second migration runs without changing source or exposing PII", async () => {
  const fixture = createFixture();
  try {
    const result = await runLegacyDatabaseValidation({ sourceDb: fixture.source, repositoryRoot });
    assert.equal(result.status, "PASS_WITH_REVIEW_QUEUE");
    assert.equal(result.copy.method, "sqlite_online_backup");
    assert.equal(result.copy.outsideRepository, true);
    assert.equal(result.copy.removed, true);
    assert.equal(result.sourceIntegrity.unchanged, true);
    assert.equal(result.sourceIntegrity.newWalAppeared, false);
    assert.equal(result.sourceIntegrity.newShmAppeared, false);
    assert.equal(result.migration.firstRunPassed, true);
    assert.equal(result.migration.secondRunPassed, true);
    assert.equal(result.migration.firstRunMigrationRecordCount, 1);
    assert.equal(result.migration.secondRunMigrationRecordCount, 1);
    assert.equal(result.migration.idempotent, true);
    assert.deepEqual(result.aggregates.afterSecondRun, result.aggregates.afterFirstRun);
    assert.equal(result.integrity.foreignKeyViolations, 0);
    assert.equal(result.foreignKeys.before.total, 0);
    assert.equal(result.foreignKeys.introducedAfterFirstRun, 0);
    assert.equal(result.foreignKeys.introducedAfterSecondRun, 0);
    assert.equal(result.integrity.sqliteIntegrity, "ok");
    assert.deepEqual(result.integrity.legacyDigestMismatches, []);
    assert.equal(result.integrity.opportunitiesStagePreserved, true);
    assert.equal(result.checks.duplicateFullTriples, 0);
    assert.equal(result.checks.duplicateMappingKeys, 0);
    assert.equal(result.checks.duplicateInitializationEvents, 0);
    assert.equal(result.checks.invalidBattlefieldIdentities, 0);
    assert.equal(result.mapping.battlefields, 1);
    assert(result.mapping.openIssues > 0);
    assert.equal(result.mapping.mappedEvents, 3);
    assert.equal(result.mapping.unmappedEvents, 1);
    assert.equal(result.mapping.mappedMeetings, 1);
    assert.equal(result.mapping.unmappedMeetings, 1);
    assert.equal(result.mapping.mappedArtifacts, 1);
    assert.equal(result.mapping.unmappedArtifacts, 1);
    const output = JSON.stringify(result);
    assert.doesNotMatch(output, /PRIVATE_PERSON_MARKER|PRIVATE_COMPANY_MARKER|private@example\.invalid/);
    assert.doesNotMatch(output, new RegExp(escapeRegExp(fixture.source)));
  } finally {
    fixture.cleanup();
  }
});

test("pre-existing foreign-key debt is reported by table and remains a warning when unchanged", async () => {
  const fixture = createFixture({ preExistingForeignKeyDebt: true });
  try {
    const result = await runLegacyDatabaseValidation({ sourceDb: fixture.source, repositoryRoot });
    assert.equal(result.status, "PASS_WITH_REVIEW_QUEUE");
    assert.deepEqual(result.foreignKeys.before.byTable, {
      b3_analysis: 1,
      inofit_offers_legacy: 1,
      p3_analysis: 1
    });
    assert.equal(result.foreignKeys.before.total, 3);
    assert.equal(result.foreignKeys.afterFirstRun.total, 3);
    assert.equal(result.foreignKeys.afterSecondRun.total, 3);
    assert.equal(result.foreignKeys.introducedAfterFirstRun, 0);
    assert.equal(result.foreignKeys.introducedAfterSecondRun, 0);
    assert.equal(result.foreignKeys.preExistingUnchanged, 3);
    assert(result.warnings.some((warning) => warning.includes("Pre-existing foreign-key violations")));
  } finally {
    fixture.cleanup();
  }
});

test("a newly introduced foreign-key violation fails validation", async () => {
  const fixture = createFixture();
  try {
    const result = await runLegacyDatabaseValidation({
      sourceDb: fixture.source,
      repositoryRoot,
      afterFirstMigrationForTesting: (database) => {
        database.pragma("foreign_keys = OFF");
        database.prepare("INSERT INTO p3_analysis (id, lead_id) VALUES (?, ?)").run(99, 999_999);
        database.pragma("foreign_keys = ON");
      }
    });
    assert.equal(result.status, "FAIL");
    assert.equal(result.foreignKeys.introducedAfterFirstRun, 1);
    assert.equal(result.foreignKeys.introducedAfterSecondRun, 1);
  } finally {
    fixture.cleanup();
  }
});

test("source-integrity policy allows an existing SHM-only coordination change", () => {
  const before = sourceFingerprint();
  const after = sourceFingerprint();
  before.shm = fileFingerprint(true, "shm-before", 10, 10);
  after.shm = fileFingerprint(true, "shm-after", 11, 11);
  const result = classifySourceIntegrity(before, after);
  assert.equal(result.unchanged, true);
  assert.equal(result.shmUnchanged, "coordination_state_changed");
});

test("source-integrity policy rejects main, WAL, and newly appeared sidecar changes", () => {
  const mainChanged = sourceFingerprint();
  mainChanged.main.hash = "main-after";
  assert.equal(classifySourceIntegrity(sourceFingerprint(), mainChanged).unchanged, "inconclusive");

  const beforeWal = sourceFingerprint();
  const afterWal = sourceFingerprint();
  beforeWal.wal = fileFingerprint(true, "wal-before", 10, 10);
  afterWal.wal = fileFingerprint(true, "wal-after", 10, 11);
  assert.equal(classifySourceIntegrity(beforeWal, afterWal).unchanged, "inconclusive");

  const newWal = sourceFingerprint();
  newWal.wal = fileFingerprint(true, "new-wal", 10, 10);
  const walResult = classifySourceIntegrity(sourceFingerprint(), newWal);
  assert.equal(walResult.unchanged, "inconclusive");
  assert.equal(walResult.newWalAppeared, true);

  const newShm = sourceFingerprint();
  newShm.shm = fileFingerprint(true, "new-shm", 10, 10);
  const shmResult = classifySourceIntegrity(sourceFingerprint(), newShm);
  assert.equal(shmResult.unchanged, "inconclusive");
  assert.equal(shmResult.newShmAppeared, true);
});

test("a retained diagnostic copy requires explicit keep-copy and remains outside the repository", async () => {
  const fixture = createFixture();
  const retainedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "inolead-retained-validation-test-"));
  const retained = path.join(retainedRoot, "retained.sqlite");
  try {
    await assert.rejects(
      runLegacyDatabaseValidation({ sourceDb: fixture.source, destinationDb: retained, repositoryRoot }),
      (error: unknown) => error instanceof LegacyDatabaseValidationError && error.code === "CUSTOM_DESTINATION_REQUIRES_KEEP"
    );
    const result = await runLegacyDatabaseValidation({
      sourceDb: fixture.source,
      destinationDb: retained,
      keepCopy: true,
      repositoryRoot
    });
    assert.equal(result.copy.retained, true);
    assert.equal(result.copy.removed, false);
    assert.equal(result.copy.outsideRepository, true);
    assert.equal(fs.existsSync(retained), true);
  } finally {
    fs.rmSync(retainedRoot, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test("a source timestamp change during validation produces FAIL rather than a false PASS", async () => {
  const fixture = createFixture();
  try {
    const result = await runLegacyDatabaseValidation({
      sourceDb: fixture.source,
      repositoryRoot,
      beforeFinalSourceFingerprint: () => {
        const stat = fs.statSync(fixture.source);
        fs.utimesSync(fixture.source, stat.atime, new Date(stat.mtimeMs + 5_000));
      }
    });
    assert.equal(result.status, "FAIL");
    assert.equal(result.sourceIntegrity.unchanged, "inconclusive");
    assert.equal(result.sourceIntegrity.mainFileHashUnchanged, true);
    assert.equal(result.sourceIntegrity.mainFileTimestampUnchanged, false);
  } finally {
    fixture.cleanup();
  }
});

test("already-migrated sources fail safely and do not emit record content", async () => {
  const fixture = createFixture({ phase51cApplied: true });
  try {
    let thrown: unknown;
    try {
      await runLegacyDatabaseValidation({ sourceDb: fixture.source, repositoryRoot });
    } catch (error) {
      thrown = error;
    }
    const output = JSON.stringify(formatValidationError(thrown));
    assert.match(output, /FOUNDATION_ALREADY_PRESENT/);
    assert.doesNotMatch(output, /PRIVATE_PERSON_MARKER|PRIVATE_COMPANY_MARKER/);
  } finally {
    fixture.cleanup();
  }
});

function createFixture(options: { phase51cApplied?: boolean; preExistingForeignKeyDebt?: boolean } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "inolead-legacy-validation-test-"));
  const source = path.join(root, "legacy.sqlite");
  const database = new Database(source);
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '', platform TEXT DEFAULT '', msg TEXT DEFAULT '', primary_company_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, normalized_name TEXT NOT NULL UNIQUE,
      website TEXT DEFAULT '', domain TEXT DEFAULT '', linkedin_url TEXT DEFAULT '', country TEXT DEFAULT '',
      city TEXT DEFAULT '', industry TEXT DEFAULT '', status TEXT DEFAULT 'active'
    );
    CREATE TABLE opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
      title TEXT NOT NULL, description TEXT DEFAULT '', stage TEXT NOT NULL DEFAULT 'discovery',
      status TEXT NOT NULL DEFAULT 'open', estimated_value REAL, currency TEXT DEFAULT '', confidence TEXT DEFAULT ''
    );
    CREATE TABLE opportunity_leads (
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE, relationship_role TEXT DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(opportunity_id,lead_id)
    );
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
    CREATE TABLE meeting_source_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
      communication_event_id INTEGER NOT NULL REFERENCES communication_events(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL DEFAULT 'source', UNIQUE(meeting_id,communication_event_id,relationship_type)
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
      change_note TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(artifact_id,version_number)
    );
    CREATE TABLE artifact_exports (
      id INTEGER PRIMARY KEY AUTOINCREMENT, artifact_id INTEGER NOT NULL REFERENCES sales_artifacts(id) ON DELETE CASCADE,
      export_type TEXT NOT NULL DEFAULT '', file_path TEXT DEFAULT '', external_url TEXT DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE content_quality_checks (
      id INTEGER PRIMARY KEY AUTOINCREMENT, content_type TEXT NOT NULL, entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL, related_content_id INTEGER, content_hash TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('passed','warning','blocked','not_checked')), score INTEGER,
      issues_json TEXT NOT NULL DEFAULT '[]', warnings_json TEXT NOT NULL DEFAULT '[]', suggestions_json TEXT NOT NULL DEFAULT '[]',
      blocked_reasons_json TEXT NOT NULL DEFAULT '[]', confidence TEXT NOT NULL DEFAULT '', checked_by TEXT NOT NULL DEFAULT 'deterministic',
      checked_at TEXT DEFAULT CURRENT_TIMESTAMP, metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE followups (id INTEGER PRIMARY KEY, lead_id INTEGER, due_date TEXT, status TEXT);
    CREATE TABLE outreach_events (id INTEGER PRIMARY KEY, lead_id INTEGER, channel TEXT, message TEXT, event_type TEXT);
    CREATE TABLE meeting_summaries (id INTEGER PRIMARY KEY, meeting_id INTEGER, summary TEXT);
    CREATE TABLE meeting_brief_reviews (id INTEGER PRIMARY KEY, meeting_id INTEGER, status TEXT);
    CREATE TABLE meeting_transcripts (id INTEGER PRIMARY KEY, meeting_id INTEGER, transcript_text TEXT);
    CREATE TABLE p3_analysis (id INTEGER PRIMARY KEY, lead_id INTEGER REFERENCES leads(id));
    CREATE TABLE b3_analysis (id INTEGER PRIMARY KEY, lead_id INTEGER REFERENCES leads(id));
    CREATE TABLE inofit_offers_legacy (id INTEGER PRIMARY KEY, lead_id INTEGER REFERENCES leads(id));

    INSERT INTO companies (id,name,normalized_name) VALUES (1,'PRIVATE_COMPANY_MARKER','private-company');
    INSERT INTO leads (id,name,email,primary_company_id) VALUES
      (1,'PRIVATE_PERSON_MARKER','private@example.invalid',1),(2,'UNMAPPED_PERSON','unmapped@example.invalid',1);
    INSERT INTO opportunities (id,company_id,title,stage) VALUES (1,1,'PRIVATE_OPPORTUNITY','discovery');
    INSERT INTO opportunity_leads (opportunity_id,lead_id) VALUES (1,1);
    INSERT INTO communication_events (id,lead_id,company_id,type,channel,direction,status,body,source,is_current_draft,created_at)
      VALUES (1,1,1,'outreach_sent','email','outbound','sent','PRIVATE_MESSAGE','fixture',0,'2026-08-01T09:00:00.000Z'),
             (2,1,1,'lead_reply','email','inbound','received','PRIVATE_REPLY','fixture',0,'2026-08-02T09:00:00.000Z'),
             (3,2,1,'outreach_draft','email','outbound','draft','UNMAPPED_PRIVATE_MESSAGE','fixture',1,'2026-08-03T09:00:00.000Z');
    INSERT INTO meetings (id,lead_id,company_id,title,starts_at) VALUES
      (1,1,1,'PRIVATE_MEETING','2026-08-10T10:00:00.000Z'),(2,2,1,'UNMAPPED_MEETING','2026-08-11T10:00:00.000Z');
    INSERT INTO meeting_source_events (meeting_id,communication_event_id) VALUES (1,2),(2,3);
    INSERT INTO sales_artifacts (id,lead_id,company_id,meeting_id,source_event_id,artifact_type,title,content_json,markdown_content)
      VALUES (1,1,1,1,2,'proposal','PRIVATE_ARTIFACT','{"body":"PRIVATE_CONTENT"}','PRIVATE_MARKDOWN'),
             (2,2,1,2,3,'proposal','UNMAPPED_ARTIFACT','{}','UNMAPPED_MARKDOWN');
    INSERT INTO artifact_versions (id,artifact_id,version_number,content_json,markdown_content,change_note)
      VALUES (1,1,1,'{"body":"PRIVATE_VERSION"}','PRIVATE_VERSION_MARKDOWN','fixture');
    INSERT INTO artifact_exports (id,artifact_id,export_type) VALUES (1,1,'markdown');
    INSERT INTO content_quality_checks (id,content_type,entity_type,entity_id,related_content_id,content_hash,status)
      VALUES (1,'proposal','artifact',1,1,'private-hash','blocked');
  `);
  if (options.preExistingForeignKeyDebt) {
    database.pragma("foreign_keys = OFF");
    database.exec(`
      INSERT INTO p3_analysis (id, lead_id) VALUES (1, 999001);
      INSERT INTO b3_analysis (id, lead_id) VALUES (1, 999002);
      INSERT INTO inofit_offers_legacy (id, lead_id) VALUES (1, 999003);
    `);
    database.pragma("foreign_keys = ON");
  }
  if (options.phase51cApplied) {
    database.exec(`CREATE TABLE battlefields (id INTEGER PRIMARY KEY);`);
  }
  database.close();
  return {
    source,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true })
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fileFingerprint(exists: boolean, hash: string, size: number, mtimeMs: number) {
  return { exists, hash, size, mtimeMs };
}

function sourceFingerprint(): SourceFingerprint {
  return {
    main: fileFingerprint(true, "main", 100, 100),
    wal: fileFingerprint(false, "", 0, 0),
    shm: fileFingerprint(false, "", 0, 0)
  };
}
